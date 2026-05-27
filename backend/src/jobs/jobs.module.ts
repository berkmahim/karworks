import { Module } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { PublicJobsController } from './public-jobs.controller';
import { RecruiterCandidatesController } from './recruiter-candidates.controller';
import { RecruiterAnalyticsController } from './recruiter-analytics.controller';
import { RecruiterCommunicationsController } from './recruiter-communications.controller';
import { RecruiterSettingsController } from './recruiter-settings.controller';
import { RecruiterIntegrationsController } from './recruiter-integrations.controller';
import { CodingInterviewModule } from '../coding-interview/coding-interview.module';
import { AuditModule } from '../audit/audit.module';
import { EmailModule } from '../email/email.module';
import { OrgModule } from '../org/org.module';
import { PdfService } from './pdf.service';

/**
 * Recruiter job-posting module. Exposes the tenant-scoped management API
 * (JobsController) and the unauthenticated magic-link landing read
 * (PublicJobsController). Exports JobsService so the sequential-interview
 * flow can resolve a posting's stage config when tagging a candidate run.
 */
@Module({
  imports: [CodingInterviewModule, AuditModule, EmailModule, OrgModule],
  controllers: [
    JobsController,
    PublicJobsController,
    RecruiterCandidatesController,
    RecruiterAnalyticsController,
    RecruiterCommunicationsController,
    RecruiterSettingsController,
    RecruiterIntegrationsController,
  ],
  providers: [JobsService, PdfService],
  exports: [JobsService],
})
export class JobsModule {}
