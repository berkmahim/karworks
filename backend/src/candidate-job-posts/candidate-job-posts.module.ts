import { Module } from '@nestjs/common';
import { SequentialInterviewModule } from '../sequential-interview/sequential-interview.module';
import { CandidateJobPostsController } from './candidate-job-posts.controller';
import { CandidateJobPostsService } from './candidate-job-posts.service';

/** Candidate-facing external job-post interview builder module. */
@Module({
  imports: [SequentialInterviewModule],
  controllers: [CandidateJobPostsController],
  providers: [CandidateJobPostsService],
})
export class CandidateJobPostsModule {}
