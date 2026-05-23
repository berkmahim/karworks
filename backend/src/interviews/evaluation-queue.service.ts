import { Injectable, Logger } from '@nestjs/common';

/** A unit of work: evaluate one interview. All other context lives on the row. */
export type EvaluationProcessor = (interviewId: string) => Promise<void>;

/**
 * A minimal in-process, single-concurrency job queue for interview evaluation.
 *
 * Why this exists: evaluation does a slow transcript fetch + a Gemini call that
 * can stall or 503 under load. Running it inside the HTTP request stranded the
 * candidate on the live page. This queue lets the endpoint enqueue and return
 * immediately while a background worker drains jobs one at a time (sequential
 * on purpose — we don't want to hammer Gemini with parallel calls).
 *
 * Durability: job *state* is persisted on the Interview row
 * (`evaluationStatus`), not here. This structure only holds the in-memory
 * run order. On restart, `InterviewsService` re-enqueues any row left in
 * QUEUED/PROCESSING (see its `onModuleInit`), so an interrupted job resumes.
 *
 * Scaling note: for multi-instance deployments this should be swapped for a
 * shared broker (BullMQ on the Redis already in the stack). The processor
 * contract here is intentionally broker-agnostic to make that swap local.
 */
@Injectable()
export class EvaluationQueueService {
  private readonly logger = new Logger(EvaluationQueueService.name);
  private processor: EvaluationProcessor | null = null;

  /** FIFO of interviewIds awaiting processing, with a de-dupe guard. */
  private readonly pending: string[] = [];
  private readonly queued = new Set<string>();
  private draining = false;

  /**
   * Wire the worker. Called once by InterviewsService at module init —
   * avoids a circular DI dependency (the queue never imports the service).
   */
  registerProcessor(processor: EvaluationProcessor): void {
    this.processor = processor;
  }

  /** Enqueue an interview for evaluation. No-op if it's already queued. */
  enqueue(interviewId: string): void {
    if (this.queued.has(interviewId)) return;
    this.queued.add(interviewId);
    this.pending.push(interviewId);
    // Fire-and-forget; drain guards against concurrent runs itself.
    void this.drain();
  }

  /** Number of jobs waiting (excludes the one currently processing). */
  get size(): number {
    return this.pending.length;
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    if (!this.processor) {
      this.logger.error('No evaluation processor registered — cannot drain');
      return;
    }
    this.draining = true;
    try {
      while (this.pending.length > 0) {
        const interviewId = this.pending.shift() as string;
        this.queued.delete(interviewId);
        try {
          await this.processor(interviewId);
        } catch (err) {
          // The processor is expected to record FAILED on the row itself; this
          // catch is the last line of defense so one bad job can't wedge the
          // whole queue.
          this.logger.error(
            `Evaluation job ${interviewId} threw out of the processor`,
            err instanceof Error ? err.stack : String(err),
          );
        }
      }
    } finally {
      this.draining = false;
    }
  }
}
