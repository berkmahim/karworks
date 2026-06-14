import { Module } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { PublicJobsController } from './public-jobs.controller';
import { CandidateInvitationsController } from './candidate-invitations.controller';
import { RecruiterCandidatesController } from './recruiter-candidates.controller';
import { RecruiterAnalyticsController } from './recruiter-analytics.controller';
import { RecruiterCommunicationsController } from './recruiter-communications.controller';
import { RecruiterSettingsController } from './recruiter-settings.controller';
import { RecruiterIntegrationsController } from './recruiter-integrations.controller';
import { JobTemplatesController } from './job-templates.controller';
import { QuestionBankController } from './question-bank.controller';
import { EmailTemplatesController } from './email-templates.controller';
import { AssessmentContentController } from './assessment-content.controller';
import { InterviewScheduleController } from './interview-schedule.controller';
import { CodingInterviewModule } from '../coding-interview/coding-interview.module';
import { AuditModule } from '../audit/audit.module';
import { EmailModule } from '../email/email.module';
import { OrgModule } from '../org/org.module';
import { CalendarModule } from '../calendar/calendar.module';
import { CreditsModule } from '../credits/credits.module';
import { PdfService } from './pdf.service';
import { JobTemplatesService } from './job-templates.service';
import { QuestionBankService } from './question-bank.service';
import { EmailTemplatesService } from './email-templates.service';
import { AssessmentContentService } from './assessment-content.service';
import { InterviewScheduleService } from './interview-schedule.service';
import { RecruiterCopilotService } from './recruiter-copilot.service';

/**
 * Recruiter job-posting module. Exposes the tenant-scoped management API
 * (JobsController) and the unauthenticated magic-link landing read
 * (PublicJobsController). Exports JobsService so the sequential-interview
 * flow can resolve a posting's stage config when tagging a candidate run.
 */
@Module({
  imports: [
    CodingInterviewModule,
    AuditModule,
    EmailModule,
    OrgModule,
    CalendarModule,
    CreditsModule,
  ],
  controllers: [
    JobsController,
    PublicJobsController,
    CandidateInvitationsController,
    RecruiterCandidatesController,
    RecruiterAnalyticsController,
    RecruiterCommunicationsController,
    RecruiterSettingsController,
    RecruiterIntegrationsController,
    JobTemplatesController,
    QuestionBankController,
    EmailTemplatesController,
    AssessmentContentController,
    InterviewScheduleController,
  ],
  providers: [
    JobsService,
    PdfService,
    JobTemplatesService,
    QuestionBankService,
    EmailTemplatesService,
    AssessmentContentService,
    InterviewScheduleService,
    RecruiterCopilotService,
  ],
  exports: [JobsService],
})
export class JobsModule {}
