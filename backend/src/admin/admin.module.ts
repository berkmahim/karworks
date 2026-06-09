import { Global, Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AdminAuthService } from './admin-auth.service';
import { AdminController } from './admin.controller';
import { AdminsController } from './admins.controller';
import { AdminService } from './admin.service';

/**
 * Platform-admin foundation. Marked global so feature modules can use
 * PlatformAdminGuard without re-importing the resolver everywhere.
 */
@Global()
@Module({
  imports: [AuditModule],
  controllers: [AdminController, AdminsController],
  providers: [AdminAuthService, AdminService],
  exports: [AdminAuthService],
})
export class AdminModule {}
