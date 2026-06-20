import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ApplicationsService } from './applications.service';
import { CandidateApplicationsController } from './candidate-applications.controller';
import { RecruiterApplicationsController } from './recruiter-applications.controller';

/**
 * ATS-style application workflow module. Exposes candidate application tracking
 * and recruiter pipeline operations while reusing the shared Prisma, storage,
 * audit, and notification infrastructure.
 */
@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [
    CandidateApplicationsController,
    RecruiterApplicationsController,
  ],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
