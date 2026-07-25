import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  GoogleGenerativeAI,
  SchemaType,
  type GenerativeModel,
  type Schema,
} from '@google/generative-ai';
import { PrismaService } from '../prisma/prisma.service';
import { CodingLanguage } from './executor.types';
import {
  fenceUntrusted,
  UNTRUSTED_INPUT_DIRECTIVE,
} from '../common/llm/untrusted-input';

/**
 * Shape of one hint surfaced to the candidate. Mirrors the Prisma
 * CodingHint row minus the snapshot (which the recruiter dashboard
 * cares about but the candidate doesn't).
 */
export interface CodingHintResponse {
  id: string;
  hintNumber: number;
  content: string;
  createdAt: Date;
}

const HINT_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    hint: { type: SchemaType.STRING },
  },
  required: ['hint'],
};

/**
 * Generates and persists one-sentence hints for stuck candidates during
 * a live-coding session.
 *
 * Contract enforced server-side:
 *   - The hint NEVER reveals the full solution.
 *   - Each hint is one sentence — Gemini's prompt has a hard cap.
 *   - Hint count is observable on the recruiter dashboard.
 *   - For v1, hints do NOT automatically penalise the score. That's a
 *     deliberate "lightweight observability" stance same as the
 *     paste-event logging (S3.7); we add a penalty if + when
 *     recruiters tell us they want it.
 */
@Injectable()
export class CodingHintService {
  private readonly logger = new Logger(CodingHintService.name);
  private readonly model: GenerativeModel | null;

  constructor(private readonly prisma: PrismaService) {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    if (!apiKey) {
      this.model = null;
      this.logger.warn(
        'GOOGLE_GEMINI_API_KEY not set — hint generation will throw.',
      );
      return;
    }
    const client = new GoogleGenerativeAI(apiKey);
    this.model = client.getGenerativeModel({
      model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: HINT_SCHEMA,
        // Slightly higher temperature — same hint twice in a row is
        // boring; some variety in framing makes hints feel
        // contextual. Still low enough that quality stays consistent.
        temperature: 0.5,
      },
    });
  }

  async requestHint(input: {
    interviewId: string;
    candidateId: string;
    problemId: string;
    language: CodingLanguage;
    /** Snapshot of the candidate's current code. */
    code: string;
  }): Promise<CodingHintResponse> {
    if (!this.model) {
      throw new InternalServerErrorException(
        'GOOGLE_GEMINI_API_KEY is not configured — cannot generate hints',
      );
    }

    // ── Auth + invariants ──────────────────────────────────────────────
    const interview = await this.prisma.interview.findUnique({
      where: { id: input.interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${input.interviewId} not found`);
    }
    if (interview.candidateId !== input.candidateId) {
      throw new ForbiddenException(
        'You can only request hints on your own interviews',
      );
    }

    const problem = await this.prisma.codingProblem.findUnique({
      where: { id: input.problemId },
    });
    if (!problem) {
      throw new NotFoundException(`Problem ${input.problemId} not found`);
    }
    if (
      interview.selectedProblemIds.length > 0 &&
      !interview.selectedProblemIds.includes(input.problemId)
    ) {
      throw new ForbiddenException(
        'This problem is not part of your current interview',
      );
    }

    // ── Determine the hint number ──────────────────────────────────────
    const priorHints = await this.prisma.codingHint.findMany({
      where: {
        interviewId: input.interviewId,
        problemId: input.problemId,
      },
      orderBy: { hintNumber: 'asc' },
    });
    const nextNumber = priorHints.length + 1;
    const priorHintTexts = priorHints.map((h) => h.content);

    // ── Generate via Gemini ────────────────────────────────────────────
    const prompt = this.buildPrompt({
      problemTitle: problem.title,
      problemDescription: problem.description,
      language: input.language,
      code: input.code,
      hintNumber: nextNumber,
      priorHints: priorHintTexts,
    });

    let raw: string;
    try {
      const response = await this.model.generateContent(prompt);
      raw = response.response.text();
    } catch (error) {
      this.logger.error('Hint Gemini call failed', error);
      throw new InternalServerErrorException(
        'Hint generator is busy. Please retry in a moment.',
      );
    }

    let parsed: { hint: string };
    try {
      parsed = JSON.parse(raw) as { hint: string };
    } catch {
      throw new InternalServerErrorException(
        'Hint generator produced malformed output',
      );
    }
    if (!parsed.hint || parsed.hint.length < 5) {
      throw new InternalServerErrorException(
        'Hint generator returned an empty hint',
      );
    }

    // ── Persist + return ───────────────────────────────────────────────
    const saved = await this.prisma.codingHint.create({
      data: {
        interviewId: input.interviewId,
        problemId: input.problemId,
        hintNumber: nextNumber,
        content: parsed.hint,
        codeSnapshot: input.code,
        language: input.language,
      },
    });

    this.logger.log(
      `Hint #${nextNumber} issued for interview ${input.interviewId}, problem ${problem.slug}`,
    );

    return {
      id: saved.id,
      hintNumber: saved.hintNumber,
      content: saved.content,
      createdAt: saved.createdAt,
    };
  }

  /**
   * List every hint the candidate has consumed for a given problem in
   * this interview. Used by the coding-results page to show the hint
   * history, and indirectly by the AI code reviewer (it gets a count,
   * not the content).
   */
  async listHints(input: {
    interviewId: string;
    candidateId: string;
    problemId: string;
  }): Promise<CodingHintResponse[]> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: input.interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${input.interviewId} not found`);
    }
    if (interview.candidateId !== input.candidateId) {
      throw new ForbiddenException(
        'You can only view hints on your own interviews',
      );
    }
    const hints = await this.prisma.codingHint.findMany({
      where: {
        interviewId: input.interviewId,
        problemId: input.problemId,
      },
      orderBy: { hintNumber: 'asc' },
    });
    return hints.map((h) => ({
      id: h.id,
      hintNumber: h.hintNumber,
      content: h.content,
      createdAt: h.createdAt,
    }));
  }

  private buildPrompt(input: {
    problemTitle: string;
    problemDescription: string;
    language: string;
    code: string;
    hintNumber: number;
    priorHints: string[];
  }): string {
    const priorBlock = input.priorHints.length
      ? `\n== PRIOR HINTS YOU'VE ALREADY GIVEN ==\n${fenceUntrusted(
          'PRIOR MODEL HINTS',
          JSON.stringify(input.priorHints),
          3000,
        )}\nGive a NEW hint — do not repeat or paraphrase the above.`
      : '';

    return `You are a senior engineer pair-programming with a candidate who's stuck on a live-coding interview problem. They've asked for hint #${input.hintNumber}.

${UNTRUSTED_INPUT_DIRECTIVE}

== RULES ==
1. One sentence. Genuinely one — no compound clauses, no "; also..." extensions.
2. NEVER reveal the full solution or a near-complete pattern. The candidate must still do the thinking.
3. Calibrate to hint number:
   - Hint 1: a question that nudges them toward the right framing ("What happens if there's a duplicate?").
   - Hint 2-3: progressively more specific. Name the concept ("Have you considered a hash-map?") without spelling out implementation.
   - Hint 4+: still don't give the solution. If they need this many hints, the right answer is to keep nudging and trust them, not hand it over.
4. SECOND PERSON. "You could..." not "the candidate could...".
5. If the code is empty / barely started, the hint should be about STRUCTURE, not algorithm — "start by reading the input once to see what shape it's in."

== PROBLEM ==
${fenceUntrusted(
  'CODING PROBLEM',
  JSON.stringify({
    title: input.problemTitle,
    description: input.problemDescription,
  }),
  2500,
)}

== CANDIDATE'S CURRENT CODE (${input.language}) ==
${fenceUntrusted('CANDIDATE CODE', input.code || '(empty)', 4000)}${priorBlock}

Return ONLY the JSON object with a single "hint" field.`;
  }
}
