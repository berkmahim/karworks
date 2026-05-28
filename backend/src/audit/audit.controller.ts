import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import { OrgAdminGuard } from '../common/guards/org-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AuditService } from './audit.service';
import { AuditLogListResponseDto } from './dto/audit-log-row.dto';
import { ListAuditLogDto } from './dto/list-audit-log.dto';

@ApiTags('audit')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard, OrgAdminGuard)
@Controller('recruiter/audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'List paginated, filtered organization audit events',
    description:
      'Returns audit rows for the active org with optional filters ' +
      '(action, actor, target type, free-text search, date range) and ' +
      '1-indexed pagination. Actor emails are resolved from the local ' +
      'OrgMember snapshot when available.',
  })
  @ApiOkResponse({ type: AuditLogListResponseDto })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListAuditLogDto,
  ): Promise<AuditLogListResponseDto> {
    return this.audit.list(req.auth.orgId!, query);
  }

  @Get('export.csv')
  @ApiOperation({
    summary: 'Export filtered audit events as CSV',
    description:
      'Returns the same filter set as the list endpoint, ignoring ' +
      'pagination, up to a hard cap. The export itself is recorded as an ' +
      '`audit.export.csv` event so downloads are traceable.',
  })
  @ApiProduces('text/csv')
  async exportCsv(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListAuditLogDto,
    @Res() res: Response,
  ): Promise<void> {
    const csv = await this.audit.exportCsv(
      req.auth.orgId!,
      req.auth.sub,
      query,
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="karworks-audit-log.csv"',
    );
    res.send(csv);
  }
}
