import { Global, Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { CreditsModule } from '../credits/credits.module';
import { InterviewsModule } from '../interviews/interviews.module';
import { OrgModule } from '../org/org.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminClerkService } from './admin-clerk.service';
import { AdminSystemController } from './admin-system.controller';
import { AdminSystemService } from './admin-system.service';
import { AdminAuditController } from './admin-audit.controller';
import { AdminCandidatesController } from './admin-candidates.controller';
import { AdminController } from './admin.controller';
import { AdminEnterpriseController } from './admin-enterprise.controller';
import { AdminJobsController } from './admin-jobs.controller';
import { AdminModerationController } from './admin-moderation.controller';
import { AdminModerationService } from './admin-moderation.service';
import { AdminOperationsService } from './admin-operations.service';
import { AdminOrgsController } from './admin-orgs.controller';
import { AdminRecruitersController } from './admin-recruiters.controller';
import { AdminsController } from './admins.controller';
import { AdminSettingsController } from './admin-settings.controller';
import { AdminUsersController } from './admin-users.controller';
import { AdminService } from './admin.service';
import { EnterpriseService } from './enterprise.service';
import { PlatformSettingsService } from './platform-settings.service';

/**
 * Platform-admin foundation. Marked global so feature modules can use
 * PlatformAdminGuard / PlatformSettingsService without re-importing here.
 */
@Global()
@Module({
  imports: [AuditModule, CreditsModule, InterviewsModule, OrgModule],
  controllers: [
    AdminController,
    AdminsController,
    AdminSettingsController,
    AdminUsersController,
    AdminOrgsController,
    AdminCandidatesController,
    AdminRecruitersController,
    AdminJobsController,
    AdminEnterpriseController,
    AdminAuditController,
    AdminModerationController,
    AdminSystemController,
  ],
  providers: [
    AdminAuthService,
    AdminClerkService,
    AdminService,
    PlatformSettingsService,
    AdminModerationService,
    AdminSystemService,
    AdminOperationsService,
    EnterpriseService,
  ],
  exports: [AdminAuthService, PlatformSettingsService],
})
export class AdminModule {}
