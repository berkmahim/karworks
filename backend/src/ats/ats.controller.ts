import {
  Body,
  Controller,
  Param,
  ParseEnumPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AtsProvider } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { OrgAdminGuard } from '../common/guards/org-admin.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AtsSyncService } from './ats-sync.service';
import { AtsIntegrationResponseDto } from '../jobs/dto/ats-integration.dto';
import {
  AtsConnectionResultDto,
  AtsSyncResultDto,
  StoreAtsCredentialsDto,
  SyncCandidateDto,
} from './dto/ats-sync.dto';

/**
 * ATS sync engine endpoints. Distinct from `recruiter/integrations` (which
 * manages the integration placeholder rows) — these handle the live engine:
 * encrypted credential storage, connection tests, and candidate pushes.
 *
 * All routes require a recruiter in an active org; credential-mutating and
 * sync-triggering routes additionally require org-admin.
 */
@ApiTags('recruiter-ats')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard, OrgAdminGuard)
@Controller('recruiter/ats')
export class AtsController {
  constructor(private readonly ats: AtsSyncService) {}

  @Put(':provider/credentials')
  @ApiOperation({
    summary: 'Store (encrypt) API credentials for an ATS provider',
    description:
      'Encrypts the provider credentials at rest (AES-256-GCM) and resets the ' +
      'integration to DISCONNECTED. Org-admin only. The credentials are never ' +
      'returned by any endpoint.',
  })
  @ApiParam({ name: 'provider', enum: AtsProvider })
  @ApiOkResponse({ type: AtsIntegrationResponseDto })
  storeCredentials(
    @Req() req: AuthenticatedRequest,
    @Param('provider', new ParseEnumPipe(AtsProvider)) provider: AtsProvider,
    @Body() dto: StoreAtsCredentialsDto,
  ): Promise<AtsIntegrationResponseDto> {
    return this.ats.storeCredentials(
      req.auth.orgId!,
      req.auth.sub,
      provider,
      dto.credentials,
    );
  }

  @Post(':provider/test')
  // External-call shaped; cap retries.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Test the stored credentials against the provider',
    description:
      'Runs the provider adapter’s connection check and persists the result ' +
      '(CONNECTED / ERROR). While providers are NOT_IMPLEMENTED this returns ' +
      'an honest "not implemented yet" message rather than a fake success.',
  })
  @ApiParam({ name: 'provider', enum: AtsProvider })
  @ApiOkResponse({ type: AtsConnectionResultDto })
  testConnection(
    @Req() req: AuthenticatedRequest,
    @Param('provider', new ParseEnumPipe(AtsProvider)) provider: AtsProvider,
  ): Promise<AtsConnectionResultDto> {
    return this.ats.testConnection(req.auth.orgId!, req.auth.sub, provider);
  }

  @Post(':provider/sync')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Push a candidate flow to the provider’s ATS',
    description:
      'Assembles the candidate snapshot for the given sequential interview ' +
      '(org-scoped) and pushes it via the provider adapter. While providers ' +
      'are NOT_IMPLEMENTED this records the attempt and returns a clear notice.',
  })
  @ApiParam({ name: 'provider', enum: AtsProvider })
  @ApiOkResponse({ type: AtsSyncResultDto })
  syncCandidate(
    @Req() req: AuthenticatedRequest,
    @Param('provider', new ParseEnumPipe(AtsProvider)) provider: AtsProvider,
    @Body() dto: SyncCandidateDto,
  ): Promise<AtsSyncResultDto> {
    return this.ats.syncCandidate(
      req.auth.orgId!,
      req.auth.sub,
      provider,
      dto.sequentialInterviewId,
    );
  }
}
