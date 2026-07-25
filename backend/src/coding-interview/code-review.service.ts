import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';

/**
 * Structured AI code-review output. Mirrors what we ask Gemini to
 * produce (via `responseSchema`) so the parsed JSON drops directly
 * into persistence + UI.
 */
export interface CodingCodeReview {
  /**
   * 2-3 sentence executive summary the results page leads with.
   * Honest but not harsh — the candidate just submitted, this is
   * post-game review, not a job rejection.
   */
  summary: string;
  /** Concrete things the candidate did well. 2-4 items, second person. */
  strengths: string[];
  /**
   * Concrete things the candidate could improve. 2-4 items, second
   * person. Specific to THEIR code, not generic platitudes.
   */
  weaknesses: string[];
  /**
   * Alternative approaches they could have taken — e.g. "this works
   * but a hash-map keeps it O(n) instead of O(n²)". 1-3 items.
   */
  alternativeApproaches: string[];
  /**
   * Big-O analysis of the submitted solution in plain English. One
   * paragraph: time complexity, space complexity, what dominates.
   */
  bigOAnalysis: string;
  /** Overall quality rating — drives the colour of the rating badge. */
  codeQualityRating: 'excellent' | 'good' | 'adequate' | 'needs_work';

  /**
   * Per-skill radar ratings — one entry per competency in
   * `CODING_SKILL_RUBRIC`. Powers the skill radar chart on the coding
   * scorecard and the future recruiter-side comparison.
   */
  skillRatings: CodingSkillRating[];
}

/** One radar-axis rating for a coding submission. */
export interface CodingSkillRating {
  /** Competency name — one of the fixed `CODING_SKILL_RUBRIC` labels. */
  skill: string;
  /** 0-100 rating for this competency. */
  score: number;
  /** One-sentence, second-person justification. */
  summary: string;
}

/**
 * Fixed radar axes for a live-coding submission. The reviewer scores
 * every one of these, so submissions are directly comparable on the
 * radar chart (and later for the recruiter side).
 */
const CODING_SKILL_RUBRIC: ReadonlyArray<{
  skill: string;
  description: string;
}> = [
  {
    skill: 'Correctness',
    description:
      'does the solution actually work — anchor this to the test pass rate',
  },
  {
    skill: 'Problem Solving',
    description:
      'soundness of the chosen approach and how the problem was decomposed',
  },
  {
    skill: 'Code Quality',
    description: 'structure, naming and idiomatic use of the language',
  },
  {
    skill: 'Efficiency',
    description: 'time and space complexity relative to the optimal solution',
  },
  {
    skill: 'Readability',
    description: 'how easily a teammate could follow and maintain the code',
  },
  {
    skill: 'Edge-Case Handling',
    description: 'robustness against boundary conditions and invalid input',
  },
];

/**
 * Gemini structured-output schema. Mirrors `CodingCodeReview` field
 * for field — Gemini fills these out and we parse the response back
 * into the typed shape.
 */
const REVIEW_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    summary: { type: SchemaType.STRING },
    strengths: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    weaknesses: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    alternativeApproaches: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    bigOAnalysis: { type: SchemaType.STRING },
    codeQualityRating: {
      type: SchemaType.STRING,
      format: 'enum',
      enum: ['excellent', 'good', 'adequate', 'needs_work'],
    },
    skillRatings: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          skill: { type: SchemaType.STRING },
          score: { type: SchemaType.INTEGER },
          summary: { type: SchemaType.STRING },
        },
        required: ['skill', 'score', 'summary'],
      },
    },
  },
  required: [
    'summary',
    'strengths',
    'weaknesses',
    'alternativeApproaches',
    'bigOAnalysis',
    'codeQualityRating',
    'skillRatings',
  ],
};

/** Input to `reviewCode()`. Kept narrow — the prompt is tightly scoped. */
export interface ReviewCodeInput {
  problemTitle: string;
  problemDescription: string;
  language: string;
  /** The candidate's submitted source code. */
  code: string;
  /**
   * Summary of how the submission did on tests. Shapes the review's
   * tone — a 10/10 review reads differently from a 2/10 one.
   */
  passedCount: number;
  totalCount: number;
  /** Per-test breakdown so the reviewer can cite specific failures. */
  perTestSummary: Array<{
    ordinal: number;
    passed: boolean;
    isHidden: boolean;
    /** Stack trace when the candidate's code threw. */
    error: string | null;
  }>;
  /**
   * Hints the candidate consumed during this session. Influences the
   * tone — heavy hint usage on a basic problem is worth surfacing.
   */
  hintsUsed: number;
}

/**
 * Generates AI code reviews for completed live-coding submissions.
 *
 * Why a separate service from the existing CodingSubmissionService?
 *   - The submission service is on the hot path (every Run + Submit
 *     hits it). Code review is opt-in (only requested when the
 *     candidate visits the results page) and slow (~2-4s Gemini
 *     call). Keeping them apart means a Gemini outage can't slow
 *     the run/submit loop.
 *   - The Gemini prompt + schema are coupled to review concerns
 *     only. Putting them next to the run/submit logic would muddy
 *     both.
 */
@Injectable()
export class CodingCodeReviewService {
  private readonly logger = new Logger(CodingCodeReviewService.name);
  private readonly model: GenerativeModel | null;

  constructor() {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.model = null;
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — coding code reviews will throw.',
      );
      return;
    }
    const client = new GoogleGenerativeAI(apiKey);
    this.model = client.getGenerativeModel({
      // Same Gemini model + temperature philosophy as the other LLM
      // calls — low temperature for consistent calibration across
      // candidates, structured output for parsing safety.
      model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: REVIEW_SCHEMA,
        temperature: 0.4,
      },
    });
  }

  async reviewCode(input: ReviewCodeInput): Promise<CodingCodeReview> {
    if (!this.model) {
      throw new InternalServerErrorException(
        'GOOGLE_GEMINI_API_KEY is not configured — cannot generate code review',
      );
    }

    const prompt = this.buildPrompt(input);
    let raw: string;
    try {
      const response = await this.model.generateContent(prompt);
      raw = response.response.text();
    } catch (error) {
      this.logger.error('Code review Gemini call failed', error);
      throw new InternalServerErrorException(
        'Code reviewer is busy. Please retry in a moment.',
      );
    }
    if (!raw) {
      throw new InternalServerErrorException(
        'Code reviewer returned an empty response',
      );
    }
    try {
      return JSON.parse(raw) as CodingCodeReview;
    } catch (error) {
      this.logger.error('Code reviewer returned non-JSON', error);
      throw new InternalServerErrorException(
        'Code reviewer produced malformed output',
      );
    }
  }

  private buildPrompt(input: ReviewCodeInput): string {
    const passRate =
      input.totalCount > 0 ? input.passedCount / input.totalCount : 0;
    const testFailureCitations = input.perTestSummary
      .filter((t) => !t.passed)
      .map(
        (t) =>
          `Test ${t.ordinal} (${t.isHidden ? 'hidden' : 'visible'}) FAILED${
            t.error ? `: ${t.error.slice(0, 200)}` : ''
          }`,
      )
      .join('\n')
      .slice(0, 2000);

    const hintHint =
      input.hintsUsed > 0
        ? `\nThe candidate used ${input.hintsUsed} hint(s) during this session — factor that into your tone.`
        : '';

    return `You are a senior engineer doing a post-submission code review for a candidate's live-coding interview. Your job:

  1. Summarise honestly. The candidate just submitted. Don't sugar-coat, but don't pile on either.
  2. Be SPECIFIC to their code — never generic platitudes ("write cleaner code"). Cite line patterns, variable choices, missing edge cases.
  3. Write in the SECOND PERSON. "You used X" not "the candidate used X".
  4. Avoid recommending complete rewrites unless the code is fundamentally wrong. Most reviews should celebrate what's there + show ONE concrete next step.

${UNTRUSTED_INPUT_DIRECTIVE}

== PROBLEM ==
${fenceUntrusted(
  'CODING PROBLEM',
  JSON.stringify({
    title: input.problemTitle,
    description: input.problemDescription,
  }),
  2500,
)}

== SUBMISSION METADATA ==
${fenceUntrusted(
  'SUBMISSION METADATA',
  JSON.stringify({ language: input.language }),
  250,
)}

== CANDIDATE SUBMISSION ==
${fenceUntrusted('SUBMITTED CODE', input.code, 5000)}

== TEST RESULTS ==
${input.passedCount} / ${input.totalCount} passed (${Math.round(passRate * 100)}%)
${fenceUntrusted(
  'CODE TEST FAILURE SUMMARY',
  testFailureCitations || '(All tests passed.)',
  2500,
)}${hintHint}

== OUTPUT GUIDANCE ==
- summary: 2-3 sentences. Lead with the headline (correct? close? wrong direction?).
- strengths: 2-4 items, SECOND PERSON, citing actual code patterns ("you used a single pass with a hashmap which gets you O(n)").
- weaknesses: 2-4 items, SECOND PERSON. If all tests passed and the code is solid, focus on style / edge cases / readability — there's almost always SOMETHING worth flagging.
- alternativeApproaches: 1-3 items. Concrete swaps ("instead of two nested loops, build a frequency map first"), not abstract advice.
- bigOAnalysis: One paragraph in plain English. State the time + space complexity and what dominates. If complexity is unclear from the code, say so.
- codeQualityRating: pick ONE of "excellent" / "good" / "adequate" / "needs_work". Default to "adequate" when you genuinely can't tell.
- skillRatings: rate the candidate on EVERY one of these ${CODING_SKILL_RUBRIC.length} competencies from 0-100, each with a one-sentence SECOND-PERSON summary. Use the exact \`skill\` label. Anchor "Correctness" to the test pass rate above; a genuinely strong submission sits around 75-90, reserve 90+ for exceptional:
${CODING_SKILL_RUBRIC.map((r) => `    - ${r.skill}: ${r.description}`).join('\n')}

Return ONLY the JSON object defined by the response schema.`;
  }
}
