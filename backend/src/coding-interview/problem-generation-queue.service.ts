import { Injectable, Logger } from '@nestjs/common';
import { CodingQuestionGeneratorService } from './coding-question-generator.service';

@Injectable()
export class ProblemGenerationQueueService {
  private readonly logger = new Logger(ProblemGenerationQueueService.name);
  private readonly queued = new Set<string>();
  private readonly pending: string[] = [];
  private draining = false;

  constructor(private readonly generator: CodingQuestionGeneratorService) {}

  enqueue(jobId: string): void {
    if (this.queued.has(jobId)) return;
    this.queued.add(jobId);
    this.pending.push(jobId);
    void this.drain();
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.pending.length > 0) {
        const jobId = this.pending.shift();
        if (!jobId) continue;
        try {
          await this.generator.generateForJob(jobId);
        } catch (error) {
          this.logger.warn(
            `Generated coding-problem job failed for ${jobId}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        } finally {
          this.queued.delete(jobId);
        }
      }
    } finally {
      this.draining = false;
    }
  }
}
