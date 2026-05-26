import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import { OrgAdminGuard } from '../common/guards/org-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AuditService } from './audit.service';

@ApiTags('audit')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard, OrgAdminGuard)
@Controller('recruiter/audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'List recent organization audit events' })
  list(@Req() req: AuthenticatedRequest) {
    return this.audit.list(req.auth.orgId!);
  }
}
