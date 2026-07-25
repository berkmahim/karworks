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
import { InterviewDifficulty } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';

/**
 * Output of `selectProblems()` — the chosen `CodingProblem` ids in the
 * order the agent should present them, plus a short rationale we surface
 * on the (Phase C) coding-plan preview screen.
 */
export interface CodingProblemSelection {
  problemIds: string[];
  rationale: string;
}

/**
 * Inputs the selector needs. Kept narrow on purpose — adding a field
 * costs a re-prompt and we want to know exactly which signals shape
 * problem choice.
 */
export interface SelectProblemsInput {
  /** Raw CV text (post-PII-redaction). May be empty. */
  cvText: string | null;
  /** Compact CV-analysis summary, same format the agent dynamic var uses. */
  cvSummary: string;
  /** JD pasted on the picker. May be empty. */
  jobDescription: string | null;
  /** Industry seniority — caps both difficulty and follow-up complexity. */
  seniority: InterviewDifficulty;
  /** Session length in minutes. Drives how many problems to assign. */
  timeBudgetMinutes: number;
  /**
   * Catalog the selector chooses from. Pre-loaded by the caller so the
   * service stays Gemini-pure and easy to test (no Prisma in the
   * Gemini call path).
   */
  catalog: Array<{
    id: string;
    slug: string;
    title: string;
    difficulty: InterviewDifficulty;
    topics: string[];
    /** Short summary — first ~200 chars of the description. */
    summaryForSelector: string;
  }>;
}

/**
 * Gemini response shape. The model returns problem SLUGS (human-readable,
 * easier to debug than UUIDs in the LLM's working memory); we resolve
 * slugs → ids on our side.
 */
interface GeminiSelectionResponse {
  problemSlugs: string[];
  rationale: string;
}

const SELECTION_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    problemSlugs: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    rationale: { type: SchemaType.STRING },
  },
  required: ['problemSlugs', 'rationale'],
};

/**
 * How many problems to assign for a given time budget. Single-problem
 * sessions are the right call for a 15-minute speed run; 45-minute
 * deep-dives can fit 2 if the seniority bar warrants it.
 */
function targetProblemCount(timeBudgetMinutes: number): {
  min: number;
  max: number;
} {
  if (timeBudgetMinutes <= 20) return { min: 1, max: 1 };
  if (timeBudgetMinutes <= 35) return { min: 1, max: 2 };
  return { min: 2, max: 3 };
}

/**
 * Gemini-driven problem picker for LIVE_CODING sessions.
 *
 * Why a separate service from the technical-screen plan generator?
 * They look similar (Gemini structured output, JD + CV context) but the
 * shapes diverge:
 *   - Plan generator produces a subarea outline (titles + focus text).
 *   - This produces problem ids from a fixed catalog.
 * Coupling them would muddy both. Cheaper to keep two focused services
 * than one polymorphic one.
 *
 * Falls through to the caller on hard failure (no Gemini key, schema
 * violation, all-slugs-invalid). The caller (auto-assign) catches and
 * falls back to the first-match-at-difficulty pick we already had.
 */
@Injectable()
export class CodingProblemSelectorService {
  private readonly logger = new Logger(CodingProblemSelectorService.name);
  private readonly model: GenerativeModel | null;

  constructor(private readonly prisma: PrismaService) {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.model = null;
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — coding-problem selector will throw, ' +
          'caller is expected to fall back to first-match logic.',
      );
      return;
    }
    const client = new GoogleGenerativeAI(apiKey);
    this.model = client.getGenerativeModel({
      // Same model + low temperature as the plan generator — we want
      // calibrated, not creative.
      model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: SELECTION_SCHEMA,
        temperature: 0.3,
      },
    });
  }

  /**
   * Build the catalog Gemini sees. Pulls every problem from the bank
   * with just the fields the model needs. Caller can then call
   * `selectProblems()` with this catalog (separated for testability —
   * a unit test can supply a fixture catalog without Prisma).
   */
  async loadCatalog(
    jobId?: string | null,
  ): Promise<SelectProblemsInput['catalog']> {
    const all = await this.prisma.codingProblem.findMany({
      where: {
        OR: [
          { source: 'CURATED' },
          ...(jobId ? [{ generatedForJobId: jobId }] : []),
        ],
      },
      select: {
        id: true,
        slug: true,
        title: true,
        difficulty: true,
        topics: true,
        description: true,
      },
    });
    return all.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      difficulty: p.difficulty,
      topics: p.topics,
      // Selector context is token-bounded — Gemini doesn't need the
      // full problem statement to pick, just the gist.
      summaryForSelector: p.description.slice(0, 240).trim(),
    }));
  }

  /**
   * Pick problem(s) from the catalog. Throws on Gemini-side failure —
   * callers should catch + fall back to a deterministic pick.
   */
  async selectProblems(
    input: SelectProblemsInput,
  ): Promise<CodingProblemSelection> {
    if (!this.model) {
      throw new InternalServerErrorException(
        'Gemini API key not configured — cannot run problem selector',
      );
    }
    if (input.catalog.length === 0) {
      throw new InternalServerErrorException(
        'Catalog is empty — run prisma/seed-coding-problems.ts',
      );
    }

    const prompt = this.buildPrompt(input);

    let raw: string;
    try {
      const response = await this.model.generateContent(prompt);
      raw = response.response.text();
    } catch (error) {
      this.logger.error('Selector Gemini call failed', error);
      throw new InternalServerErrorException(
        'Problem selector is busy. Please retry in a moment.',
      );
    }

    if (!raw) {
      throw new InternalServerErrorException(
        'Selector returned an empty response',
      );
    }

    let parsed: GeminiSelectionResponse;
    try {
      parsed = JSON.parse(raw) as GeminiSelectionResponse;
    } catch (error) {
      this.logger.error('Selector returned non-JSON', error);
      throw new InternalServerErrorException(
        'Selector produced malformed output',
      );
    }

    // Resolve slugs → ids. Drop any slug the model invented that
    // doesn't exist in the catalog (Gemini occasionally hallucinates
    // problem names; we filter rather than fail).
    const bySlug = new Map(input.catalog.map((p) => [p.slug, p]));
    const resolvedIds: string[] = [];
    const droppedSlugs: string[] = [];
    for (const slug of parsed.problemSlugs ?? []) {
      const hit = bySlug.get(slug);
      if (hit) {
        resolvedIds.push(hit.id);
      } else {
        droppedSlugs.push(slug);
      }
    }
    if (droppedSlugs.length > 0) {
      this.logger.warn(
        `Selector returned unknown slugs (ignored): ${droppedSlugs.join(', ')}`,
      );
    }

    const { min, max } = targetProblemCount(input.timeBudgetMinutes);
    // Clamp to budget bounds. Too few = caller falls back; too many =
    // truncate to max.
    if (resolvedIds.length < min) {
      throw new InternalServerErrorException(
        `Selector returned only ${resolvedIds.length} valid problem(s); need at least ${min}`,
      );
    }
    const trimmed = resolvedIds.slice(0, max);

    return {
      problemIds: trimmed,
      rationale:
        typeof parsed.rationale === 'string' && parsed.rationale.length > 0
          ? parsed.rationale
          : 'Selected to match your seniority and the role you’re preparing for.',
    };
  }

  /**
   * Build the Gemini prompt. Separate method so the prompt diff stays
   * reviewable when we iterate on it.
   */
  private buildPrompt(input: SelectProblemsInput): string {
    const { min, max } = targetProblemCount(input.timeBudgetMinutes);

    const catalogBlock = fenceUntrusted(
      'CODING PROBLEM CATALOG',
      JSON.stringify(input.catalog),
      16_000,
    );

    const jdBlock = input.jobDescription
      ? `=== JOB DESCRIPTION ===\n${fenceUntrusted(
          'JOB DESCRIPTION',
          input.jobDescription,
          4000,
        )}`
      : '=== JOB DESCRIPTION ===\n(none provided)';

    const cvBlock = input.cvText
      ? `=== CANDIDATE CV (PII-redacted) ===\n${fenceUntrusted(
          'CANDIDATE CV',
          input.cvText,
          4000,
        )}`
      : '=== CANDIDATE CV ===\n(no CV on file)';

    return `You are a senior engineering hiring manager picking coding problem(s) for a live, voice-narrated coding interview. You are NOT writing the problem — you're SELECTING from a fixed catalog.

== TASK ==
Pick ${min === max ? `exactly ${min}` : `between ${min} and ${max}`} problem(s) from the catalog below, in the order the candidate should solve them (easiest first if more than one).

${UNTRUSTED_INPUT_DIRECTIVE}

== CALIBRATION ==
- Candidate seniority: ${input.seniority}. Choose problems whose difficulty value matches this exactly. Going one tier easier is acceptable for a warm-up first problem; going harder is NOT (we don't want candidates demoralised on the wrong end of the curve).
- Time budget: ${input.timeBudgetMinutes} minutes. Each problem typically eats ${Math.round(input.timeBudgetMinutes / max)} minutes once you account for discussion + edge cases.

== RECONCILE CV vs JD ==
- If the JD demands specific algorithmic skills the CV doesn't evidence, pick a problem in that area.
- If CV + JD overlap on topics: pick a problem that lets the candidate showcase that overlap.
- If no JD is present, use the CV's strongest signal to bias the pick — but still respect seniority.

== FORBIDDEN ==
- Inventing slugs not in the catalog. Use the slugs verbatim.
- Returning problems at a difficulty above the candidate's seniority.
- Picking two problems on the same topic (variety beats depth-on-one).

== CATALOG ==
${catalogBlock}

${jdBlock}

== CV SUMMARY (Gemini-generated) ==
${fenceUntrusted('MODEL-GENERATED CV SUMMARY', input.cvSummary, 4000)}

${cvBlock}

== OUTPUT ==
Return JSON with:
  - problemSlugs: array of slugs from the catalog, length ${min === max ? `= ${min}` : `between ${min} and ${max}`}
  - rationale: 1-2 sentences in SECOND PERSON ("Your CV emphasises X but the role asks for Y, so we picked Z to bridge that gap.") shown verbatim to the candidate on the coding-plan preview.`;
  }
}
