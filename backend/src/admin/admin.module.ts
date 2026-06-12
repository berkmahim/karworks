import { Global, Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { CreditsModule } from '../credits/credits.module';
import { InterviewsModule } from '../interviews/interviews.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminSystemController } from './admin-system.controller';
import { AdminSystemService } from './admin-system.service';
import { AdminAuditController } from './admin-audit.controller';
import { AdminController } from './admin.controller';
import { AdminModerationController } from './admin-moderation.controller';
import { AdminModerationService } from './admin-moderation.service';
import { AdminOrgsController } from './admin-orgs.controller';
import { AdminsController } from './admins.controller';
import { AdminSettingsController } from './admin-settings.controller';
import { AdminUsersController } from './admin-users.controller';
import { AdminService } from './admin.service';
import { PlatformSettingsService } from './platform-settings.service';

/**
 * Platform-admin foundation. Marked global so feature modules can use
 * PlatformAdminGuard / PlatformSettingsService without re-importing here.
 */
@Global()
@Module({
  imports: [AuditModule, CreditsModule, InterviewsModule],
  controllers: [
    AdminController,
    AdminsController,
    AdminSettingsController,
    AdminUsersController,
    AdminOrgsController,
    AdminAuditController,
    AdminModerationController,
    AdminSystemController,
  ],
  providers: [
    AdminAuthService,
    AdminService,
    PlatformSettingsService,
    AdminModerationService,
    AdminSystemService,
  ],
  exports: [AdminAuthService, PlatformSettingsService],
})
export class AdminModule {}
