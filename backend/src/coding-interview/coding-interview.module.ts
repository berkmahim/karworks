import { Module } from '@nestjs/common';
import { ExecutorService } from './executor.service';
import { ProblemBankService } from './problem-bank.service';
import { CodingSubmissionService } from './coding-submission.service';
import { CodingProblemSelectorService } from './coding-problem-selector.service';
import { CodingCodeReviewService } from './code-review.service';
import { CodingHintService } from './coding-hint.service';
import { CodingQuestionGeneratorService } from './coding-question-generator.service';
import { ProblemGenerationQueueService } from './problem-generation-queue.service';
import { CodingInterviewController } from './coding-interview.controller';

/**
 * Live-coding module.
 *
 * PrismaModule is global so no explicit import. ExecutorService talks to
 * Piston over HTTP — no module dependency required (reads its own env
 * config). The selector service is exported so InterviewsService can
 * pull it in for the auto-assign endpoint.
 */
@Module({
  controllers: [CodingInterviewController],
  providers: [
    ExecutorService,
    ProblemBankService,
    CodingSubmissionService,
    CodingProblemSelectorService,
    CodingCodeReviewService,
    CodingHintService,
    CodingQuestionGeneratorService,
    ProblemGenerationQueueService,
  ],
  exports: [
    ExecutorService,
    ProblemBankService,
    CodingSubmissionService,
    CodingProblemSelectorService,
    CodingHintService,
    CodingQuestionGeneratorService,
    ProblemGenerationQueueService,
  ],
})
export class CodingInterviewModule {}
