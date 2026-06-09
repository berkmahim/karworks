import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { AuditLogListResponseDto } from '../audit/dto/audit-log-row.dto';
import { ListAuditLogDto } from '../audit/dto/list-audit-log.dto';
import { AdminService } from './admin.service';

@ApiTags('platform-admin-audit')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard)
@Controller('admin/audit')
export class AdminAuditController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  @ApiOperation({
    summary: 'List platform-wide audit events',
    description:
      'Unscoped audit feed for platform operators. Recruiter audit remains tenant-scoped.',
  })
  @ApiResponse({ status: 200, type: AuditLogListResponseDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(@Query() query: ListAuditLogDto): Promise<AuditLogListResponseDto> {
    return this.admin.listPlatformAudit(query);
  }
}
