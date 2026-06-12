import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import IORedis, { type Redis } from 'ioredis';

/** A unit of work: evaluate one interview. All other context lives on the row. */
export type EvaluationProcessor = (interviewId: string) => Promise<void>;

const QUEUE_NAME = 'interview-evaluation';
const JOB_NAME = 'evaluate';

/**
 * Background job queue for interview evaluation, with two backends:
 *
 *  - **BullMQ (Redis)** when `REDIS_URL` is set — the production path. Jobs are
 *    durable in Redis and processed by a Worker, so evaluation works correctly
 *    across MULTIPLE backend instances (any instance's worker can pick up any
 *    job; a crash doesn't lose queued work).
 *  - **In-process** otherwise — a single-node FIFO drain. Keeps local dev, CI
 *    and tests running with zero infrastructure.
 *
 * Both share one contract: `registerProcessor(fn)` + `enqueue(interviewId)`.
 * The processor (`InterviewsService.processEvaluation`) is idempotent and owns
 * its own transient-error retries, so we run BullMQ jobs at `attempts: 1` and
 * de-dupe by `jobId = interviewId`.
 *
 * Why evaluation needs a queue at all: it does a slow transcript fetch + a
 * Gemini call that can stall/503 under load. Running it inside the HTTP request
 * stranded the candidate; off-request processing fixes that.
 */
@Injectable()
export class EvaluationQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EvaluationQueueService.name);
  private processor: EvaluationProcessor | null = null;

  // ── BullMQ (Redis) backend — only set when REDIS_URL is configured ──
  private connection: Redis | null = null;
  private queue: Queue | null = null;
  private worker: Worker | null = null;

  // ── In-process fallback backend ──
  private readonly pending: string[] = [];
  private readonly queued = new Set<string>();
  private draining = false;

  onModuleInit(): void {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) {
      this.logger.log(
        'REDIS_URL not set — evaluation queue running in-process (single node)',
      );
      return;
    }

    // BullMQ requires `maxRetriesPerRequest: null` on the connection its
    // blocking commands use.
    this.connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
    this.queue = new Queue(QUEUE_NAME, { connection: this.connection });
    this.worker = new Worker(
      QUEUE_NAME,
      async (job) => {
        const interviewId = (job.data as { interviewId: string }).interviewId;
        if (!this.processor) {
          // Should never happen — InterviewsService registers the processor at
          // boot before any job runs. Throw so BullMQ keeps the job for retry.
          throw new Error('Evaluation processor not registered');
        }
        await this.processor(interviewId);
      },
      // Sequential per instance — don't hammer Gemini with parallel calls.
      { connection: this.connection, concurrency: 1 },
    );
    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `Evaluation job ${job?.id ?? '?'} failed in worker: ${err.message}`,
      );
    });
    this.logger.log('Evaluation queue running on BullMQ (Redis)');
  }

  async onModuleDestroy(): Promise<void> {
    // Close worker first (stops pulling new jobs), then queue + connection.
    await this.worker?.close();
    await this.queue?.close();
    await this.connection?.quit();
  }

  /**
   * Wire the worker body. Called once by InterviewsService at module init —
   * avoids a circular DI dependency (the queue never imports the service).
   */
  registerProcessor(processor: EvaluationProcessor): void {
    this.processor = processor;
  }

  /**
   * Enqueue an interview for evaluation. De-duped: a second enqueue while the
   * same interview is still pending/active is ignored. Returns immediately.
   */
  enqueue(interviewId: string): void {
    if (this.queue) {
      // `jobId: interviewId` de-dupes against any not-yet-removed job. Jobs are
      // removed on completion (processEvaluation always completes — it records
      // FAILED on the row rather than throwing), so a later retry re-enqueues
      // cleanly.
      void this.queue
        .add(
          JOB_NAME,
          { interviewId },
          {
            jobId: interviewId,
            attempts: 1,
            removeOnComplete: true,
            removeOnFail: { count: 100 },
          },
        )
        .catch((err: unknown) => {
          this.logger.error(
            `Failed to enqueue evaluation job ${interviewId} to BullMQ`,
            err instanceof Error ? err.stack : String(err),
          );
        });
      return;
    }

    // In-process fallback.
    if (this.queued.has(interviewId)) return;
    this.queued.add(interviewId);
    this.pending.push(interviewId);
    void this.drain();
  }

  /** Pending count for the in-process backend (0 in Redis mode). */
  get size(): number {
    return this.pending.length;
  }

  /**
   * Live queue depth for the admin System page. Works on both backends; the
   * in-process fallback reports its FIFO length (failed jobs aren't retained
   * there — the row's evaluationStatus is the durable failure record).
   */
  async stats(): Promise<{
    backend: 'bullmq' | 'in-process';
    counts: {
      waiting: number;
      active: number;
      delayed: number;
      failed: number;
    };
  }> {
    if (this.queue) {
      const c = await this.queue.getJobCounts(
        'waiting',
        'active',
        'delayed',
        'failed',
      );
      return {
        backend: 'bullmq',
        counts: {
          waiting: c.waiting ?? 0,
          active: c.active ?? 0,
          delayed: c.delayed ?? 0,
          failed: c.failed ?? 0,
        },
      };
    }
    return {
      backend: 'in-process',
      counts: {
        waiting: this.pending.length,
        active: this.draining ? 1 : 0,
        delayed: 0,
        failed: 0,
      },
    };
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
          // The processor records FAILED on the row itself; this catch is the
          // last line of defense so one bad job can't wedge the whole queue.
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
