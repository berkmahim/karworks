import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AtsController } from './ats.controller';
import { AtsSyncService } from './ats-sync.service';

/**
 * ATS sync engine module. Exposes the provider-agnostic engine
 * (credential storage, connection test, candidate push). AuditModule supplies
 * AuditService so every credential/test/sync action is traceable. PrismaService
 * comes from the global PrismaModule.
 */
@Module({
  imports: [AuditModule],
  controllers: [AtsController],
  providers: [AtsSyncService],
  exports: [AtsSyncService],
})
export class AtsModule {}
