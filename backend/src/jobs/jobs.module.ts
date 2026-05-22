import { Module } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { PublicJobsController } from './public-jobs.controller';
import { RecruiterCandidatesController } from './recruiter-candidates.controller';
import { CodingInterviewModule } from '../coding-interview/coding-interview.module';

/**
 * Recruiter job-posting module. Exposes the tenant-scoped management API
 * (JobsController) and the unauthenticated magic-link landing read
 * (PublicJobsController). Exports JobsService so the sequential-interview
 * flow can resolve a posting's stage config when tagging a candidate run.
 */
@Module({
  imports: [CodingInterviewModule],
  controllers: [
    JobsController,
    PublicJobsController,
    RecruiterCandidatesController,
  ],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
