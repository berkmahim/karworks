import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { GeminiAnalysisService } from './gemini-analysis.service';
import { GdprService } from './gdpr.service';
import { AuditModule } from '../audit/audit.module';
import { CreditsModule } from '../credits/credits.module';

@Module({
  // AuditModule supplies AuditService so GdprService can trace self-service
  // export / erasure actions. CreditsModule meters CV analysis.
  imports: [AuditModule, CreditsModule],
  controllers: [UsersController],
  providers: [UsersService, GeminiAnalysisService, GdprService],
  // Exported so the Clerk webhook controller (WebhooksModule) can sync
  // the User table on user.created / user.updated / user.deleted.
  exports: [UsersService],
})
export class UsersModule {}
