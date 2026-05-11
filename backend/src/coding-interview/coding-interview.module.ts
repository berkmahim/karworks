import { Module } from '@nestjs/common';
import { ExecutorService } from './executor.service';
import { ProblemBankService } from './problem-bank.service';
import { CodingSubmissionService } from './coding-submission.service';
import { CodingInterviewController } from './coding-interview.controller';

/**
 * Live-coding module. Wires the three services + the controller.
 *
 * PrismaModule is global so no explicit import. ExecutorService talks to
 * Judge0 over HTTP — no module dependency required (it reads its own
 * env config). We expose ExecutorService in `exports` because future
 * modules (e.g. an AI agent that wants to dry-run reference solutions)
 * will need it.
 */
@Module({
  controllers: [CodingInterviewController],
  providers: [ExecutorService, ProblemBankService, CodingSubmissionService],
  exports: [ExecutorService, ProblemBankService, CodingSubmissionService],
})
export class CodingInterviewModule {}
