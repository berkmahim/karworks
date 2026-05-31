import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ExecutorService, ExecutionResult } from './executor.service';
import { CodingLanguage, SUPPORTED_LANGUAGES } from './executor.types';
import {
  type FunctionTypeSignature,
  parseHarnessOutput,
  type HarnessTestInput,
  type ParsedTestOutput,
} from './harnesses/common';
import { buildJavaScriptHarness } from './harnesses/javascript.harness';
import { buildTypeScriptHarness } from './harnesses/typescript.harness';
import { buildPythonHarness } from './harnesses/python.harness';
import { buildJavaHarness } from './harnesses/java.harness';
import { buildGoHarness } from './harnesses/go.harness';
import { buildCSharpHarness } from './harnesses/csharp.harness';
import { buildCppHarness } from './harnesses/cpp.harness';
import { computeCodingScore } from './coding-score';
import {
  computeIntegritySignals,
  type CodingIntegritySignals,
} from './integrity-score';
import {
  CodingCodeReviewService,
  type CodingCodeReview,
} from './code-review.service';

/**
 * Per-test result surfaced to the candidate's UI. Stable shape regardless
 * of whether the case was visible or hidden — the controller decides
 * what to redact for hidden cases before sending to the client.
 */
export interface PerTestResult {
  testId: string;
  /** 1-indexed display ordinal so the UI can say "Test 3 failed". */
  ordinal: number;
  isHidden: boolean;
  passed: boolean;
  /** Candidate's actual return value (JSON-stringified). Hidden when isHidden. */
  actual: string | null;
  /** Expected return value (JSON-stringified). Always hidden when isHidden. */
  expected: string | null;
  /** Stack trace when the candidate's code threw. */
  error: string | null;
  /** Per-test runtime in ms (captured by the harness, not Judge0). */
  runtimeMs: number;
}

/**
 * Aggregate result returned by `runOrSubmit`. The "did this submission
 * happen at all" channel is separate from per-test results — compile
 * errors are a single top-level issue, not per-test.
 */
export interface RunResult {
  submissionId: string;
  passedCount: number;
  totalCount: number;
  /** Sum of per-test runtime in ms. */
  totalRuntimeMs: number;
  /** Peak memory across the run, in KB. */
  totalMemoryKb: number | null;
  /**
   * Top-level failure mode that prevented per-test execution. Surfaced
   * directly to the UI ("Compile error: ...", "Time limit exceeded").
   * Null on a clean run.
   */
  topLevelError: {
    kind:
      | 'compile_error'
      | 'time_limit'
      | 'runtime_error'
      | 'harness_error'
      | 'internal_error';
    message: string;
  } | null;
  /** One row per test the harness attempted. */
  perTest: PerTestResult[];
}

/**
 * CodingSubmissionService is the top-level orchestrator for a candidate's
 * "Run" and "Submit" presses on a coding interview.
 *
 * Run vs Submit:
 *   - **Run** (isFinal=false) → executes against VISIBLE test cases only.
 *     Fast feedback, doesn't lock anything in. The user can run as many
 *     times as they want.
 *   - **Submit** (isFinal=true) → executes against ALL test cases
 *     (visible + hidden). The evaluator only counts isFinal submissions
 *     when scoring the post-interview report.
 *
 * Both modes persist a CodingSubmission row so the replay page can show
 * the candidate's iteration history and the AI agent has a record to
 * reason about during pair-programming.
 */
@Injectable()
export class CodingSubmissionService {
  private readonly logger = new Logger(CodingSubmissionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly executor: ExecutorService,
    private readonly codeReviewer: CodingCodeReviewService,
  ) {}

  async runOrSubmit(input: {
    interviewId: string;
    candidateId: string;
    problemId: string;
    language: string;
    code: string;
    isFinal: boolean;
    /**
     * Optional client-collected behavioural signals (paste/blur). Pass
     * through to persistence verbatim; no validation/normalisation
     * here — that lives in the DTO at the controller boundary.
     */
    behaviorEvents?: unknown[];
  }): Promise<RunResult> {
    const {
      interviewId,
      candidateId,
      problemId,
      code,
      isFinal,
      behaviorEvents,
    } = input;
    const language = this.normaliseLanguage(input.language);

    // ── 1. Load + authorise ──────────────────────────────────────────
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You can only run code on your own interviews',
      );
    }

    const problem = await this.prisma.codingProblem.findUnique({
      where: { id: problemId },
      include: { testCases: { orderBy: { ordinal: 'asc' } } },
    });
    if (!problem) {
      throw new NotFoundException(`Problem ${problemId} not found`);
    }
    // The problem must have been chosen for this interview by the plan
    // generator. Without this check, a curious candidate could probe any
    // problem in the bank by hitting the API directly.
    if (
      interview.selectedProblemIds.length > 0 &&
      !interview.selectedProblemIds.includes(problemId)
    ) {
      throw new ForbiddenException(
        'This problem is not part of your current interview',
      );
    }

    // ── 2. Pick which test cases run ─────────────────────────────────
    // Run mode = visible only (fast feedback). Submit = everything.
    const testsToRun = isFinal
      ? problem.testCases
      : problem.testCases.filter((t) => !t.isHidden);
    if (testsToRun.length === 0) {
      throw new BadRequestException('No test cases to run for this problem');
    }

    // ── 3. Build the harness + execute ───────────────────────────────
    const harnessInput: HarnessTestInput[] = testsToRun.map((t) => ({
      id: t.id,
      args: t.input as unknown[],
    }));
    const signature = this.signatureForLanguage(
      problem.typeSignatures,
      language,
    );
    const wrappedSource = this.buildHarness(
      language,
      code,
      harnessInput,
      signature,
    );
    const exec = await this.executor.runCode(language, wrappedSource);

    // ── 4. Resolve top-level failures vs per-test results ────────────
    const topLevelError = this.deriveTopLevelError(exec);
    const parsedRows = parseHarnessOutput(exec.stdout);

    const perTest = this.joinExpectedWithActual(
      testsToRun.map((t) => ({
        testId: t.id,
        ordinal: t.ordinal,
        isHidden: t.isHidden,
        expected: t.expected as unknown,
      })),
      parsedRows,
      topLevelError !== null,
    );

    const passedCount = perTest.filter((p) => p.passed).length;
    const totalRuntimeMs = perTest.reduce(
      (sum, p) => sum + (Number.isFinite(p.runtimeMs) ? p.runtimeMs : 0),
      0,
    );

    // ── 5. Persist + return ──────────────────────────────────────────
    const saved = await this.prisma.codingSubmission.create({
      data: {
        interviewId,
        problemId,
        language,
        code,
        passedCount,
        totalCount: perTest.length,
        totalRuntimeMs: Math.round(totalRuntimeMs),
        totalMemoryKb: exec.memoryKb,
        // Cast through unknown — Prisma's Json input type is generic but
        // the structural shape is guaranteed by `perTest` above.
        perTestResults: perTest as unknown as Prisma.InputJsonValue,
        isFinal,
        // Persist behaviour events verbatim. Empty array → still
        // persist so we can distinguish "client sent zero events"
        // from "client didn't send the payload at all".
        ...(behaviorEvents !== undefined
          ? {
              behaviorEvents:
                behaviorEvents as unknown as Prisma.InputJsonValue,
            }
          : {}),
      },
    });

    this.logger.log(
      `${isFinal ? 'Submit' : 'Run'} for problem ${problem.slug} by ${candidateId}: ` +
        `${passedCount}/${perTest.length} passed (${language}, ${Math.round(totalRuntimeMs)}ms)`,
    );

    return {
      submissionId: saved.id,
      passedCount,
      totalCount: perTest.length,
      totalRuntimeMs: Math.round(totalRuntimeMs),
      totalMemoryKb: exec.memoryKb,
      topLevelError,
      perTest,
    };
  }

  /**
   * Fetch the latest FINAL submission for a (interview, problem) pair.
   * The coding-results page calls this to know what to render: the
   * candidate's final code, per-test breakdown, and (lazily) the AI
   * code review.
   *
   * Returns null when the candidate has run code but never hit Submit
   * — the page treats this as "you haven't submitted yet; go back and
   * submit before reviewing".
   */
  async getLatestFinalSubmission(input: {
    interviewId: string;
    candidateId: string;
    problemId: string;
  }): Promise<{
    submissionId: string;
    code: string;
    language: string;
    passedCount: number;
    totalCount: number;
    totalRuntimeMs: number;
    totalMemoryKb: number | null;
    perTestResults: PerTestResult[];
    codeReview: CodingCodeReview | null;
    integrity: CodingIntegritySignals;
    createdAt: Date;
  } | null> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: input.interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${input.interviewId} not found`);
    }
    if (interview.candidateId !== input.candidateId) {
      throw new ForbiddenException(
        'You can only view your own coding submissions',
      );
    }

    const submission = await this.prisma.codingSubmission.findFirst({
      where: {
        interviewId: input.interviewId,
        problemId: input.problemId,
        isFinal: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!submission) return null;

    return {
      submissionId: submission.id,
      code: submission.code,
      language: submission.language,
      passedCount: submission.passedCount,
      totalCount: submission.totalCount,
      totalRuntimeMs: submission.totalRuntimeMs ?? 0,
      totalMemoryKb: submission.totalMemoryKb,
      // perTestResults is stored as Json; cast back to typed shape.
      // Seed-time invariant guarantees structure, no defensive shaping
      // here.
      perTestResults: submission.perTestResults as unknown as PerTestResult[],
      codeReview:
        (submission.codeReview as unknown as CodingCodeReview) ?? null,
      integrity: computeIntegritySignals(
        this.jsonArray(submission.behaviorEvents),
        { finalCodeLength: submission.code.length },
      ),
      createdAt: submission.createdAt,
    };
  }

  /**
   * Generate (or return the cached) AI code review for a submission.
   *
   * - First call: runs Gemini, persists the result on the row, returns it.
   * - Subsequent calls: returns the cached review without re-calling
   *   Gemini. The candidate can re-visit the results page as often as
   *   they want — only the FIRST visit burns a Gemini call.
   *
   * Ownership is enforced via the interview row, same as every other
   * coding endpoint.
   */
  async getOrGenerateCodeReview(input: {
    submissionId: string;
    candidateId: string;
  }): Promise<CodingCodeReview> {
    const submission = await this.prisma.codingSubmission.findUnique({
      where: { id: input.submissionId },
      include: {
        problem: true,
        interview: true,
      },
    });
    if (!submission) {
      throw new NotFoundException(`Submission ${input.submissionId} not found`);
    }
    if (submission.interview.candidateId !== input.candidateId) {
      throw new ForbiddenException('You can only review your own submissions');
    }

    // Return cached review if we have one.
    if (submission.codeReview) {
      return submission.codeReview as unknown as CodingCodeReview;
    }

    // Count hints the candidate used on this problem so the reviewer
    // can factor that in ("you needed 3 hints to get there").
    const hintsUsed = await this.prisma.codingHint.count({
      where: {
        interviewId: submission.interviewId,
        problemId: submission.problemId,
      },
    });

    const perTest = submission.perTestResults as unknown as PerTestResult[];

    const review = await this.codeReviewer.reviewCode({
      problemTitle: submission.problem.title,
      problemDescription: submission.problem.description,
      language: submission.language,
      code: submission.code,
      passedCount: submission.passedCount,
      totalCount: submission.totalCount,
      perTestSummary: perTest.map((p) => ({
        ordinal: p.ordinal,
        passed: p.passed,
        isHidden: p.isHidden,
        error: p.error,
      })),
      hintsUsed,
    });

    // Persist so the next visit is free.
    await this.prisma.codingSubmission.update({
      where: { id: submission.id },
      data: { codeReview: review as unknown as Prisma.InputJsonValue },
    });

    this.logger.log(
      `Code review generated for submission ${submission.id} (problem=${submission.problem.slug}, hints=${hintsUsed})`,
    );
    return review;
  }

  /**
   * Aggregate every CodingSubmission row for an interview into a single
   * 0-100 score, or null when the candidate hasn't submitted anything
   * final yet.
   *
   * This is what feeds:
   *   - The dashboard's overallScore column for LIVE_CODING rows
   *   - The global-report averages (LIVE_CODING contributes its score
   *     here alongside InterviewEvaluation.overallScore from voice
   *     interviews)
   *
   * Returning `null` (vs `0`) for "no submissions yet" matters — it lets
   * downstream aggregators skip unscored interviews instead of dragging
   * the candidate's average to zero. See `computeCodingScore` for the
   * full scoring contract.
   */
  async getInterviewCodingScore(interviewId: string): Promise<number | null> {
    const submissions = await this.prisma.codingSubmission.findMany({
      where: { interviewId },
      select: {
        problemId: true,
        passedCount: true,
        totalCount: true,
        isFinal: true,
        createdAt: true,
      },
    });
    return computeCodingScore(submissions);
  }

  /**
   * Batch variant of {@link getInterviewCodingScore}: resolve the coding score
   * for many interviews in a SINGLE query. The recruiter leaderboard derives a
   * score per candidate's coding stage; doing that per-row was an N+1. Returns
   * a Map keyed by interviewId — an interview with no submissions maps to null
   * (same contract as the single-id method).
   */
  async getInterviewCodingScores(
    interviewIds: string[],
  ): Promise<Map<string, number | null>> {
    const result = new Map<string, number | null>();
    if (interviewIds.length === 0) return result;

    // Seed every requested id with null so callers always get an entry.
    for (const id of interviewIds) result.set(id, null);

    const submissions = await this.prisma.codingSubmission.findMany({
      where: { interviewId: { in: interviewIds } },
      select: {
        interviewId: true,
        problemId: true,
        passedCount: true,
        totalCount: true,
        isFinal: true,
        createdAt: true,
      },
    });

    // Group submissions by interview, then score each group with the same
    // pure function the single-id path uses.
    const byInterview = new Map<string, typeof submissions>();
    for (const sub of submissions) {
      const bucket = byInterview.get(sub.interviewId) ?? [];
      bucket.push(sub);
      byInterview.set(sub.interviewId, bucket);
    }
    for (const [id, subs] of byInterview) {
      result.set(id, computeCodingScore(subs));
    }
    return result;
  }

  async getInterviewIntegritySignals(
    interviewId: string,
  ): Promise<CodingIntegritySignals | null> {
    const submissions = await this.prisma.codingSubmission.findMany({
      where: { interviewId, isFinal: true },
      select: {
        code: true,
        behaviorEvents: true,
      },
    });
    if (submissions.length === 0) return null;

    return computeIntegritySignals(
      submissions.flatMap((submission) =>
        this.jsonArray(submission.behaviorEvents),
      ),
      {
        finalCodeLength: submissions.reduce(
          (sum, submission) => sum + submission.code.length,
          0,
        ),
      },
    );
  }

  // ── Helpers ──────────────────────────────────────────────────────────

  private jsonArray(value: Prisma.JsonValue): unknown[] {
    return Array.isArray(value) ? value : [];
  }

  /**
   * Validate language input + narrow the type. Accepts case-insensitive
   * input ("JavaScript" → "javascript") so the frontend can send labels
   * straight from the language picker without normalising.
   */
  private normaliseLanguage(language: string): CodingLanguage {
    const lower = language.toLowerCase();
    if (!SUPPORTED_LANGUAGES.includes(lower as CodingLanguage)) {
      throw new BadRequestException(
        `Language "${language}" is not supported. Supported: ${SUPPORTED_LANGUAGES.join(', ')}`,
      );
    }
    return lower as CodingLanguage;
  }

  /**
   * Wrap candidate source with the per-language test harness. Phase B
   * adds TypeScript + Python on top of JavaScript. Java/Go/C# need a
   * per-problem type-signature schema (typed languages can't reflect
   * on a JSON `args` array the way dynamic ones can) — that's Phase C.
   */
  private buildHarness(
    language: CodingLanguage,
    code: string,
    tests: HarnessTestInput[],
    signature: FunctionTypeSignature | null,
  ): string {
    switch (language) {
      case 'javascript':
        return buildJavaScriptHarness(code, tests);
      case 'typescript':
        return buildTypeScriptHarness(code, tests);
      case 'python':
        return buildPythonHarness(code, tests);
      case 'java':
        return buildJavaHarness(
          code,
          tests,
          this.requireSignature(language, signature),
        );
      case 'go':
        return buildGoHarness(
          code,
          tests,
          this.requireSignature(language, signature),
        );
      case 'csharp':
        return buildCSharpHarness(
          code,
          tests,
          this.requireSignature(language, signature),
        );
      case 'cpp':
        return buildCppHarness(
          code,
          tests,
          this.requireSignature(language, signature),
        );
      default:
        throw new BadRequestException(
          `Language "${String(language)}" is not supported by the coding harness.`,
        );
    }
  }

  private requireSignature(
    language: CodingLanguage,
    signature: FunctionTypeSignature | null,
  ): FunctionTypeSignature {
    if (!signature) {
      throw new BadRequestException(
        `Problem is missing a type signature for "${language}".`,
      );
    }
    return signature;
  }

  private signatureForLanguage(
    value: Prisma.JsonValue,
    language: CodingLanguage,
  ): FunctionTypeSignature | null {
    if (!this.isRecord(value)) return null;
    const raw = value[language];
    if (!this.isRecord(raw) || !Array.isArray(raw.params)) return null;
    if (typeof raw.returns !== 'string') return null;
    if (!raw.params.every((param: unknown) => typeof param === 'string')) {
      return null;
    }
    return {
      params: raw.params,
      returns: raw.returns,
    } as FunctionTypeSignature;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  /**
   * Translate Judge0's normalised status into our top-level error model.
   * Returns null when Judge0 reported success (or wrong-answer, which is
   * a per-test concern, not a top-level one).
   */
  private deriveTopLevelError(
    exec: ExecutionResult,
  ): RunResult['topLevelError'] {
    switch (exec.status) {
      case 'success':
      case 'wrong_answer':
        // Wrong answer is a per-test concern — Judge0 reports it when
        // expected_output is set, which we don't use because we compare
        // structurally on the backend. Treat as success here.
        return null;
      case 'compile_error':
        return {
          kind: 'compile_error',
          message: exec.compileOutput || exec.stderr || 'Compile error',
        };
      case 'time_limit':
        return {
          kind: 'time_limit',
          message:
            'Your code exceeded the time limit. Check for infinite loops ' +
            'or O(n²) work on large inputs.',
        };
      case 'runtime_error':
        return {
          kind: 'runtime_error',
          message:
            exec.stderr ||
            'Runtime error — your code crashed during execution.',
        };
      case 'internal_error':
      default:
        return {
          kind: 'internal_error',
          message:
            'The code executor hit an internal error. Please retry; if it persists, contact support.',
        };
    }
  }

  /**
   * Build the per-test result list by joining each expected test case
   * with the parsed harness row (if any). When a top-level error
   * happened (e.g. compile error), the harness produced no output at
   * all — every test is marked failed.
   */
  private joinExpectedWithActual(
    expected: Array<{
      testId: string;
      ordinal: number;
      isHidden: boolean;
      expected: unknown;
    }>,
    actual: ParsedTestOutput[],
    topLevelFailed: boolean,
  ): PerTestResult[] {
    const byId = new Map<string, ParsedTestOutput>();
    for (const row of actual) byId.set(row.id, row);

    return expected.map((e) => {
      const a = byId.get(e.testId);
      const expectedJson = JSON.stringify(e.expected);

      // No harness row → either compile failure, runtime failure before
      // this test, or the harness itself threw. Either way: not passed.
      if (!a) {
        return {
          testId: e.testId,
          ordinal: e.ordinal,
          isHidden: e.isHidden,
          passed: false,
          actual: null,
          expected: e.isHidden ? null : expectedJson,
          error: topLevelFailed
            ? null // top-level error already surfaced separately
            : 'Test did not run',
          runtimeMs: 0,
        };
      }

      const passed =
        a.error === null && a.output !== null && a.output === expectedJson;

      return {
        testId: e.testId,
        ordinal: e.ordinal,
        isHidden: e.isHidden,
        passed,
        actual: e.isHidden ? null : a.output,
        expected: e.isHidden ? null : expectedJson,
        error: a.error,
        runtimeMs: a.runtimeMs,
      };
    });
  }
}
