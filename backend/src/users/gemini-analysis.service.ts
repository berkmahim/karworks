import { Injectable, Logger } from '@nestjs/common';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
} from '@google/generative-ai';

/**
 * Shape produced by the CV analysis pipeline. Mirrors the `CvAnalysis` Prisma
 * model 1:1 so the caller can upsert the returned object directly (minus the
 * server-generated `id`, `userId`, `createdAt`).
 */
export interface StructuredCvAnalysis {
  overallScore: number;
  strengths: string[];
  weaknesses: string[];
  growthAreas: string[];
  projectFeedback: string;
  marketFit: string;
}

/**
 * Optional per-user context that makes Gemini's judgement sharper. Every field
 * is optional — the prompt degrades gracefully if the candidate hasn't filled
 * in their profile yet.
 */
export interface CandidateContext {
  targetRole?: string | null;
  experienceLevel?: string | null;
  techStack?: string[] | null;
}

/**
 * Gemini-powered CV analysis engine.
 *
 * Encapsulates all direct interaction with `@google/generative-ai`. The rest
 * of the codebase depends on this class (never on the SDK itself) so we can
 * swap to a different LLM vendor with a single-file change.
 *
 * SOLID posture:
 *   - (S) single responsibility: turn a CV into a `StructuredCvAnalysis`
 *   - (O) open/closed: callers program against the return shape, not Gemini
 *   - (D) dependency inversion: `UsersService` does not import the SDK
 *
 * The API key is read **only** from `process.env.GOOGLE_GEMINI_API_KEY` and is
 * never logged, echoed back in responses, nor passed through any other side
 * channel. If the key is absent the service reports `isConfigured() === false`
 * and the caller is expected to fall back to the deterministic mock.
 */
@Injectable()
export class GeminiAnalysisService {
  private readonly logger = new Logger(GeminiAnalysisService.name);
  private readonly model: GenerativeModel | null;
  private readonly modelName = process.env.GEMINI_MODEL ?? 'gemini-1.5-flash';

  constructor() {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — CV analysis will use the deterministic mock.',
      );
      this.model = null;
      return;
    }

    const client = new GoogleGenerativeAI(apiKey);
    this.model = client.getGenerativeModel({
      model: this.modelName,
      // Force structured JSON output shaped exactly like `CvAnalysis`. This
      // removes the usual "Markdown / code fence" post-processing step and
      // makes the response safe to persist without ad-hoc parsing.
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: SchemaType.OBJECT,
          properties: {
            overallScore: {
              type: SchemaType.INTEGER,
              description: 'Market-fit score for the target role, 0-100.',
            },
            strengths: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description: 'Concrete technical strengths visible on the CV.',
            },
            weaknesses: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description: 'Brutally honest gaps the CV reveals.',
            },
            growthAreas: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.STRING },
              description:
                'Specific skills/topics the candidate should invest in next.',
            },
            projectFeedback: {
              type: SchemaType.STRING,
              description:
                'Deep architectural review of the listed projects, including hidden strengths aligned with the target role.',
            },
            marketFit: {
              type: SchemaType.STRING,
              description:
                'Narrative paragraph evaluating fit against the declared target role.',
            },
          },
          required: [
            'overallScore',
            'strengths',
            'weaknesses',
            'growthAreas',
            'projectFeedback',
            'marketFit',
          ],
        },
      },
    });
    this.logger.log(`Gemini CV analysis engine ready (model=${this.modelName})`);
  }

  /**
   * @returns true if a live Gemini model is wired up for this process.
   *          When false, `analyze()` will throw — callers must fall back.
   */
  isConfigured(): boolean {
    return this.model !== null;
  }

  /**
   * Run a deep CV analysis. Returns structured JSON conforming to
   * `StructuredCvAnalysis`. Throws if the model is not configured, if the API
   * call fails, or if the response cannot be parsed / validated.
   *
   * @param cvText   Raw parsed CV text (from `User.cvText`).
   * @param context  Optional candidate profile fields that sharpen the prompt.
   */
  async analyze(
    cvText: string,
    context: CandidateContext = {},
  ): Promise<StructuredCvAnalysis> {
    if (!this.model) {
      throw new Error(
        'Gemini model is not configured — GOOGLE_GEMINI_API_KEY missing',
      );
    }

    const prompt = this.buildPrompt(cvText, context);

    const response = await this.model.generateContent(prompt);
    const raw = response.response.text();

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Gemini returned non-JSON payload for CV analysis');
    }

    return this.coerce(parsed);
  }

  /**
   * Builds the system+user prompt. Kept separate from `analyze()` so it can
   * be unit-tested without touching the network. Deliberately uses plain
   * prose — Gemini does better with clear narrative than with rigid
   * template scaffolding.
   */
  private buildPrompt(cvText: string, context: CandidateContext): string {
    const targetRole = context.targetRole?.trim() || 'a senior software engineering role';
    const experienceLevel = context.experienceLevel?.trim() || 'unspecified';
    const techStack =
      context.techStack && context.techStack.length > 0
        ? context.techStack.join(', ')
        : 'unspecified';

    return [
      'You are a brutally honest, senior staff-level engineering hiring manager.',
      'You are reviewing a candidate CV and must produce a deep, structured evaluation.',
      '',
      `Target role: ${targetRole}`,
      `Declared experience level: ${experienceLevel}`,
      `Declared tech stack: ${techStack}`,
      '',
      'Instructions:',
      '- Score the CV from 0 to 100 on market fit for the target role. Be calibrated, not generous.',
      '- Identify 3-6 concrete technical strengths visible on the CV.',
      '- Identify 3-6 brutally honest weaknesses or gaps. Be specific (system design, testing culture, measurable impact, leadership signal, etc.).',
      '- List 3-5 growth areas the candidate should invest in next.',
      '- Write a deep architectural review of the listed projects. Call out missing trade-off narratives, capacity reasoning, failure-mode analysis. Surface HIDDEN STRENGTHS that align with the target role but may be underplayed.',
      '- Write a narrative market-fit paragraph evaluating the candidate against the target role.',
      '- Return ONLY the JSON object matching the declared response schema. Do not wrap it in markdown. Do not add commentary.',
      '',
      '--- CV TEXT BEGINS ---',
      cvText,
      '--- CV TEXT ENDS ---',
    ].join('\n');
  }

  /**
   * Validates and coerces Gemini's parsed response into a
   * `StructuredCvAnalysis`. Gemini with `responseSchema` is very well-behaved
   * but we still defend against partial/garbled outputs so bad data never
   * reaches the database.
   */
  private coerce(raw: unknown): StructuredCvAnalysis {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Gemini response is not an object');
    }
    const obj = raw as Record<string, unknown>;

    const overallScore = Math.round(
      Math.min(100, Math.max(0, Number(obj.overallScore))),
    );
    if (!Number.isFinite(overallScore)) {
      throw new Error('Gemini response missing a numeric overallScore');
    }

    const strengths = this.asStringArray(obj.strengths, 'strengths');
    const weaknesses = this.asStringArray(obj.weaknesses, 'weaknesses');
    const growthAreas = this.asStringArray(obj.growthAreas, 'growthAreas');
    const projectFeedback = this.asString(obj.projectFeedback, 'projectFeedback');
    const marketFit = this.asString(obj.marketFit, 'marketFit');

    return {
      overallScore,
      strengths,
      weaknesses,
      growthAreas,
      projectFeedback,
      marketFit,
    };
  }

  private asStringArray(value: unknown, field: string): string[] {
    if (!Array.isArray(value)) {
      throw new Error(`Gemini response field '${field}' is not an array`);
    }
    return value
      .filter((v): v is string => typeof v === 'string')
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
  }

  private asString(value: unknown, field: string): string {
    if (typeof value !== 'string') {
      throw new Error(`Gemini response field '${field}' is not a string`);
    }
    return value.trim();
  }
}
