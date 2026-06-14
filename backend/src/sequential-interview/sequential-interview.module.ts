import { Module } from '@nestjs/common';
import { SequentialInterviewController } from './sequential-interview.controller';
import { SequentialInterviewService } from './sequential-interview.service';
import { CodingInterviewModule } from '../coding-interview/coding-interview.module';
import { EmailModule } from '../email/email.module';
import { CreditsModule } from '../credits/credits.module';
import { JobsModule } from '../jobs/jobs.module';

/**
 * Sequential-interview module. Wires the controller + service.
 *
 * CodingInterviewModule is imported because the sequential service
 * needs CodingSubmissionService.getInterviewCodingScore to compute the
 * coding stage's score on read. PrismaModule is global.
 */
@Module({
  imports: [CodingInterviewModule, EmailModule, CreditsModule, JobsModule],
  controllers: [SequentialInterviewController],
  providers: [SequentialInterviewService],
  exports: [SequentialInterviewService],
})
export class SequentialInterviewModule {}
