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
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Specialization,
} from '@prisma/client';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';

/**
 * One subarea on the generated outline. Same shape as the legacy static
 * `SubArea` in `frontend/lib/interview-plan.ts` so the dynamic-variable
 * builder can swap them transparently.
 */
export interface GeneratedSubArea {
  /** Short title shown in the prompt outline ("API versioning"). */
  title: string;
  /** One sentence describing what the agent is probing for. */
  focus: string;
}

/**
 * Output of `generatePlan()` — also the shape persisted on
 * `Interview.generatedPlan`.
 */
export interface GeneratedInterviewPlan {
  /** 4-7 subareas, ordered. */
  subareas: GeneratedSubArea[];
  /** Per-subarea follow-up cap, calibrated to seniority + time budget. */
  maxFollowupsPerSubarea: number;
  /**
   * One paragraph summarising how the plan reconciles the CV against the
   * JD. Surfaced verbatim on the preview screen so the candidate can
   * sanity-check before starting.
   */
  rationale: string;
}

/**
 * Inputs the generator needs. Kept narrow on purpose — adding a field
 * costs a re-prompt and we want to know exactly which signals shape the
 * outline.
 */
export interface GeneratePlanInput {
  /** Raw CV text (post-PII-redaction). May be empty for users without one. */
  cvText: string | null;
  /**
   * Compact summary of the candidate's stored Gemini CV analysis. Same
   * format the agent's `candidate_cv_analysis` dynamic variable uses.
   */
  cvSummary: string;
  /** Job description the candidate pasted on the picker. May be empty. */
  jobDescription: string | null;
  /** Industry seniority level the candidate is calibrating against. */
  seniority: InterviewDifficulty;
  /** Top-level interview kind (drives prompt branching). */
  category: InterviewCategory;
  /** Optional discipline hint when the user used Advanced settings. */
  discipline: Discipline | null;
  /** Optional specialization hint when the user used Advanced settings. */
  specialization: Specialization | null;
  /** Target session length in minutes. Drives subarea count + follow-up cap. */
  timeBudgetMinutes: number;
}

/**
 * Soft response shape Gemini fills via structured output. Names match the
 * `GeneratedInterviewPlan` interface so the parsed JSON drops in directly.
 */
const PLAN_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    subareas: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING },
          focus: { type: SchemaType.STRING },
        },
        required: ['title', 'focus'],
      },
    },
    maxFollowupsPerSubarea: { type: SchemaType.NUMBER },
    rationale: { type: SchemaType.STRING },
  },
  required: ['subareas', 'maxFollowupsPerSubarea', 'rationale'],
};

/**
 * Per-seniority follow-up caps. The model is told to respect these but we
 * also clamp the response server-side as a safety net so a runaway plan
 * can't blow the budget.
 */
const FOLLOWUP_CAP_BY_SENIORITY: Record<InterviewDifficulty, number> = {
  INTERN: 1,
  JUNIOR: 1,
  MID: 2,
  SENIOR: 3,
  STAFF: 4,
};

/**
 * Per-time-budget subarea targets. 3 subareas in a 15-min slot is already
 * tight; 7 in a 45-min slot is the upper end before pacing breaks.
 */
function targetSubareaCount(timeBudgetMinutes: number): {
  min: number;
  max: number;
} {
  if (timeBudgetMinutes <= 15) return { min: 3, max: 4 };
  if (timeBudgetMinutes <= 30) return { min: 4, max: 6 };
  return { min: 5, max: 7 };
}

/**
 * PlanGeneratorService is the per-session, JD-aware replacement for the
 * static `getInterviewPlan()` in `frontend/lib/interview-plan.ts`.
 *
 * It calls Gemini with a structured-output schema and produces an outline
 * tailored to:
 *   - what the candidate has done (CV + analysis)
 *   - what the role requires (JD)
 *   - how senior they're being interviewed for
 *   - how long the session is
 *
 * The output is persisted on the Interview row (`generatedPlan`) so the
 * agent reads the EXACT plan the candidate previewed — preview ↔ live
 * session contract is deterministic.
 *
 * Failures fall through to the caller; in practice the controller catches
 * them and the entry flow drops back to the static plan so a Gemini
 * outage doesn't block the session.
 */
@Injectable()
export class PlanGeneratorService {
  private readonly logger = new Logger(PlanGeneratorService.name);
  private readonly model: GenerativeModel | null;

  constructor() {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.model = null;
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY is not set — dynamic plan generation will throw',
      );
      return;
    }
    const client = new GoogleGenerativeAI(apiKey);
    this.model = client.getGenerativeModel({
      // Same model as the evaluator + CV analyser so we're not stacking
      // multiple model versions in a single deploy.
      model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: PLAN_SCHEMA,
        // Keep temperature low — we want consistent calibration across
        // re-runs of the same inputs, not creative interview design.
        temperature: 0.4,
      },
    });
  }

  /**
   * Generate the outline. Throws InternalServerErrorException on Gemini
   * failure or schema-violating output — the caller (controller) is
   * responsible for falling back to the static plan + surfacing a friendly
   * error to the user.
   */
  async generatePlan(
    input: GeneratePlanInput,
  ): Promise<GeneratedInterviewPlan> {
    if (!this.model) {
      throw new InternalServerErrorException(
        'Gemini API key not configured — cannot generate dynamic plan',
      );
    }

    const prompt = this.buildPrompt(input);
    const seniorityCap = FOLLOWUP_CAP_BY_SENIORITY[input.seniority];
    const { min: minSubareas, max: maxSubareas } = targetSubareaCount(
      input.timeBudgetMinutes,
    );

    let raw: string;
    try {
      const response = await this.model.generateContent(prompt);
      raw = response.response.text();
    } catch (error) {
      this.logger.error('Plan-generator Gemini call failed', error);
      throw new InternalServerErrorException(
        'Plan generator is busy right now. Please retry in a moment.',
      );
    }

    if (!raw) {
      throw new InternalServerErrorException(
        'Plan generator returned an empty response',
      );
    }

    let parsed: GeneratedInterviewPlan;
    try {
      parsed = JSON.parse(raw) as GeneratedInterviewPlan;
    } catch (error) {
      this.logger.error('Plan generator returned non-JSON', error);
      throw new InternalServerErrorException(
        'Plan generator produced malformed output',
      );
    }

    // Defensive clamping — Gemini occasionally ignores the requested
    // maxima even with structured output. Slice / clamp instead of
    // throwing so a slightly-off plan still ships.
    const clampedSubareas = parsed.subareas
      .filter((s) => typeof s.title === 'string' && typeof s.focus === 'string')
      .slice(0, maxSubareas);
    if (clampedSubareas.length < minSubareas) {
      // Too few is more dangerous than too many — the agent runs out of
      // material and starts asking the same question twice. Throw so the
      // caller falls back to the static plan, which always has enough.
      throw new InternalServerErrorException(
        `Plan generator returned only ${clampedSubareas.length} subareas (need at least ${minSubareas})`,
      );
    }

    const clampedFollowups = Math.max(
      1,
      Math.min(
        seniorityCap,
        Number.isFinite(parsed.maxFollowupsPerSubarea)
          ? parsed.maxFollowupsPerSubarea
          : seniorityCap,
      ),
    );

    return {
      subareas: clampedSubareas,
      maxFollowupsPerSubarea: clampedFollowups,
      rationale:
        typeof parsed.rationale === 'string' && parsed.rationale.length > 0
          ? parsed.rationale
          : 'Plan generated from your CV and the job description.',
    };
  }

  /** Build the Gemini prompt. Kept as a separate method so it's diff-friendly. */
  private buildPrompt(input: GeneratePlanInput): string {
    const { min: minSubareas, max: maxSubareas } = targetSubareaCount(
      input.timeBudgetMinutes,
    );
    const seniorityCap = FOLLOWUP_CAP_BY_SENIORITY[input.seniority];

    const categoryFraming = (() => {
      switch (input.category) {
        case 'SYSTEM_DESIGN':
          return 'This is a system-design interview. Subareas should be design problems / architectural concerns (e.g. "Designing a rate limiter", "Choosing a data store"), not knowledge checks.';
        case 'HR':
          return 'This is a behavioural interview. Subareas should be themes (collaboration, ambiguity, ownership), not technical topics.';
        case 'LIVE_CODING':
          return 'This is a live-coding interview. Subareas should be coding problems calibrated to seniority, not theory questions.';
        case 'AI_USAGE':
          return 'This is an AI usage assessment. Subareas should test prompt framing, context gathering, iteration strategy, verification, and responsible human review of AI-generated work.';
        case 'ENGLISH_PROFICIENCY':
          return 'This is an English proficiency assessment. Subareas should test spoken clarity, grammar, vocabulary, fluency, comprehension, and professional technical communication.';
        case 'TECHNICAL':
        default:
          return 'This is a technical screen. Subareas should be specific technical topics the candidate must demonstrate they understand.';
      }
    })();

    const trackHint =
      input.discipline || input.specialization
        ? `\nThe candidate has explicitly chosen this track: discipline=${input.discipline ?? 'any'}, specialization=${input.specialization ?? 'any'}. Bias the plan toward this track but DO NOT ignore the JD if it pulls in a different direction.`
        : '';

    const jdBlock = input.jobDescription
      ? `=== JOB DESCRIPTION (the role the candidate is preparing for) ===\n${fenceUntrusted(
          'JOB DESCRIPTION',
          input.jobDescription,
          4000,
        )}\n\nWhen the JD and CV emphasise different stacks, the JD wins for "what to test" — the candidate must demonstrate skills the role demands. Use the CV to gauge depth on overlapping topics and to find weaknesses worth probing.`
      : "=== JOB DESCRIPTION ===\n(none provided — fall back to the candidate's declared target role and CV)";

    const cvBlock = input.cvText
      ? `=== CANDIDATE CV (verbatim, PII-redacted) ===\n${fenceUntrusted(
          'CANDIDATE CV',
          input.cvText,
          4000,
        )}`
      : '=== CANDIDATE CV ===\n(no CV on file — base the plan on the JD only)';

    return `You are a senior engineering hiring manager designing the OUTLINE for one technical interview. You are NOT writing the questions — only the topic outline. The agent will phrase the actual questions during the live session.

${UNTRUSTED_INPUT_DIRECTIVE}

${categoryFraming}

== CONSTRAINTS ==
- Generate between ${minSubareas} and ${maxSubareas} subareas, in the order they should be covered.
- Each subarea has a short title (3-6 words) and a one-sentence focus describing what the agent is probing for. The focus is read by the agent — it must be precise enough to differentiate from other subareas.
- Calibrate to seniority "${input.seniority}". An ${input.seniority} candidate at this role would face questions about: ${seniorityGuidance(input.seniority)}
- Set maxFollowupsPerSubarea to ${seniorityCap} (the seniority's natural cap; do NOT exceed it).
- Time budget: ${input.timeBudgetMinutes} minutes. Each subarea gets roughly ${Math.round(input.timeBudgetMinutes / Math.round((minSubareas + maxSubareas) / 2))} minutes including follow-ups — pick subareas that genuinely fit that budget, not ones that need 20 minutes each.
- DO NOT include "introduction", "warm-up", or "wrap-up" subareas — those are part of the agent's session structure, not the outline.
${trackHint}

== HOW TO RECONCILE CV vs JD ==
- If the JD requires skills the CV does not evidence: those are PRIORITY subareas — the candidate must prove them today.
- If the CV evidences skills the JD does not require: include AT MOST one such subarea, to verify CV claims, but do not let it dominate.
- If CV and JD overlap heavily: drill on tradeoffs and edge cases the candidate's seniority should master.
- Use the CV summary's identified weaknesses to choose probe angles within each subarea (write that into the focus sentence).

== RATIONALE ==
After the subareas, write a single paragraph (~3 sentences) explaining why this outline. Mention:
- the strongest CV-vs-JD tension
- which subarea is the highest-stakes
- one thing the agent should be lenient about and why

The candidate sees this rationale verbatim on the preview screen — write it in the second person ("Your CV emphasises X but the role asks for Y..."), not the third.

${jdBlock}

== CV SUMMARY (Gemini-generated) ==
${input.cvSummary}

${cvBlock}

Return only the JSON object defined by the response schema.`;
  }
}

function seniorityGuidance(level: InterviewDifficulty): string {
  switch (level) {
    case 'INTERN':
      return 'definitions, fundamentals, "what does X mean / when would you use Y" — never trade-offs, never system-level reasoning.';
    case 'JUNIOR':
      return 'fundamentals + basic trade-offs, with concrete examples from coursework or first internship; not architecture.';
    case 'MID':
      return 'production tradeoffs, real debugging stories, "why did you choose X over Y" with at least one example from their work.';
    case 'SENIOR':
      return 'architecture, edge cases, code-review judgement, mentoring, "what would break this at 10x scale" — expect them to lead the conversation.';
    case 'STAFF':
      return 'cross-system reasoning, organisational influence, deep specialisation, multi-quarter projects, "convince me your decision was right vs the obvious alternative".';
  }
}
