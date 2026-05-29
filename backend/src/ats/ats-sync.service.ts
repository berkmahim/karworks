import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AtsIntegration, AtsProvider, IntegrationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { retryOnUniqueConflict } from '../common/prisma/retry-on-unique-conflict';
import {
  decryptCredential,
  encryptCredential,
} from '../common/crypto/credential-cipher';
import { AtsIntegrationResponseDto } from '../jobs/dto/ats-integration.dto';
import { AtsConnectionResultDto, AtsSyncResultDto } from './dto/ats-sync.dto';
import {
  AtsCandidatePayload,
  AtsProviderClient,
} from './ats-provider-client.interface';
import { createAtsAdapter } from './adapters/not-implemented.adapter';

/**
 * AtsSyncService is the provider-agnostic ATS sync ENGINE.
 *
 * Scope (locked decision): the engine + the provider interface are complete —
 * credentials are encrypted at rest, the right adapter is selected per
 * provider and constructed with decrypted context, results are persisted and
 * audit-logged. The provider adapters themselves are deliberately
 * NOT_IMPLEMENTED stubs (see `adapters/not-implemented.adapter.ts`); shipping a
 * live provider means replacing one stub, with no change to this service.
 *
 * Every method is strictly org-scoped via `clerkOrgId` so one tenant can never
 * read or mutate another's integration or push another tenant's candidate.
 */
@Injectable()
export class AtsSyncService {
  private readonly logger = new Logger(AtsSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Encrypt and store (replace) the API credentials for a provider. Resets the
   * integration to DISCONNECTED — the recruiter must re-run a connection test
   * after changing credentials — and clears any prior error.
   */
  async storeCredentials(
    clerkOrgId: string,
    actorUserId: string,
    provider: AtsProvider,
    credentials: string,
  ): Promise<AtsIntegrationResponseDto> {
    const encrypted = encryptCredential(credentials);
    const row = await retryOnUniqueConflict(() =>
      this.prisma.atsIntegration.upsert({
        where: { clerkOrgId_provider: { clerkOrgId, provider } },
        create: {
          clerkOrgId,
          provider,
          status: IntegrationStatus.DISCONNECTED,
          encryptedCredentials: encrypted,
          createdByUserId: actorUserId,
          updatedByUserId: actorUserId,
        },
        update: {
          encryptedCredentials: encrypted,
          status: IntegrationStatus.DISCONNECTED,
          lastError: null,
          updatedByUserId: actorUserId,
        },
      }),
    );

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'ats.credentials.store',
      targetType: 'AtsIntegration',
      targetId: row.id,
      metadata: { provider },
    });
    this.logger.log(
      `Stored encrypted ATS credentials for org ${clerkOrgId} / ${provider}`,
    );
    return this.toResponse(row);
  }

  /**
   * Validate stored credentials against the provider via its adapter, then
   * persist the resulting status (CONNECTED / ERROR) and message.
   */
  async testConnection(
    clerkOrgId: string,
    actorUserId: string,
    provider: AtsProvider,
  ): Promise<AtsConnectionResultDto> {
    const row = await this.getIntegrationOrThrow(clerkOrgId, provider);
    const adapter = this.buildAdapter(row);

    const result = await adapter.testConnection();
    const status = result.ok
      ? IntegrationStatus.CONNECTED
      : IntegrationStatus.ERROR;

    await this.prisma.atsIntegration.update({
      where: { id: row.id },
      data: {
        status,
        lastError: result.ok ? null : result.message,
        updatedByUserId: actorUserId,
      },
    });

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'ats.connection.test',
      targetType: 'AtsIntegration',
      targetId: row.id,
      metadata: { provider, ok: result.ok },
    });
    return { ok: result.ok, message: result.message };
  }

  /**
   * Push one candidate (sequential interview flow) to the provider's ATS. The
   * flow is org-scoped: a flow belonging to another tenant 404s.
   */
  async syncCandidate(
    clerkOrgId: string,
    actorUserId: string,
    provider: AtsProvider,
    sequentialInterviewId: string,
  ): Promise<AtsSyncResultDto> {
    const row = await this.getIntegrationOrThrow(clerkOrgId, provider);
    const adapter = this.buildAdapter(row);
    const payload = await this.buildCandidatePayload(
      clerkOrgId,
      sequentialInterviewId,
    );

    const result = await adapter.pushCandidate(payload);

    await this.prisma.atsIntegration.update({
      where: { id: row.id },
      data: {
        lastSyncAt: new Date(),
        lastError: result.ok ? null : result.message,
        ...(result.ok ? {} : { status: IntegrationStatus.ERROR }),
        updatedByUserId: actorUserId,
      },
    });

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'ats.candidate.sync',
      targetType: 'SequentialInterview',
      targetId: sequentialInterviewId,
      metadata: { provider, ok: result.ok, externalId: result.externalId },
    });
    this.logger.log(
      `ATS sync (${provider}) for flow ${sequentialInterviewId}: ok=${result.ok}`,
    );
    return {
      ok: result.ok,
      externalId: result.externalId,
      message: result.message,
    };
  }

  // ── Private helpers ─────────────────────────────────────────────────────

  /** Load the integration for this org+provider or 404. */
  private async getIntegrationOrThrow(
    clerkOrgId: string,
    provider: AtsProvider,
  ): Promise<AtsIntegration> {
    const row = await this.prisma.atsIntegration.findUnique({
      where: { clerkOrgId_provider: { clerkOrgId, provider } },
    });
    if (!row) {
      throw new NotFoundException(
        `No ${provider} integration configured for this organization`,
      );
    }
    return row;
  }

  /**
   * Decrypt the stored credentials and construct the provider adapter. Throws
   * a 400 when no credentials are stored yet, so the caller gets a clear
   * "store credentials first" signal rather than an opaque decrypt error.
   */
  private buildAdapter(row: AtsIntegration): AtsProviderClient {
    if (!row.encryptedCredentials) {
      throw new BadRequestException(
        `No credentials stored for ${row.provider} — store credentials before testing or syncing.`,
      );
    }
    const credentials = decryptCredential(row.encryptedCredentials);
    return createAtsAdapter(row.provider, {
      credentials,
      externalTenantId: row.externalTenantId,
    });
  }

  /**
   * Assemble the candidate snapshot pushed to the ATS from a sequential
   * interview flow. Scoped to the org so cross-tenant ids 404. The blended
   * score is read from the technical stage's evaluation when present.
   */
  private async buildCandidatePayload(
    clerkOrgId: string,
    sequentialInterviewId: string,
  ): Promise<AtsCandidatePayload> {
    const flow = await this.prisma.sequentialInterview.findUnique({
      where: { id: sequentialInterviewId },
      select: {
        id: true,
        clerkOrgId: true,
        status: true,
        completedAt: true,
        technicalInterviewId: true,
        candidate: { select: { email: true } },
        job: { select: { title: true } },
      },
    });
    if (!flow || flow.clerkOrgId !== clerkOrgId) {
      throw new NotFoundException('Candidate pipeline not found');
    }

    let overallScore: number | null = null;
    if (flow.technicalInterviewId) {
      const evaluation = await this.prisma.interviewEvaluation.findUnique({
        where: { interviewId: flow.technicalInterviewId },
        select: { overallScore: true },
      });
      overallScore = evaluation?.overallScore ?? null;
    }

    return {
      sequentialInterviewId: flow.id,
      candidateEmail: flow.candidate.email,
      jobTitle: flow.job?.title ?? null,
      overallScore,
      flowStatus: flow.status,
      completedAt: flow.completedAt,
    };
  }

  /** Map a row to the safe response DTO (never exposes the ciphertext). */
  private toResponse(row: AtsIntegration): AtsIntegrationResponseDto {
    return {
      id: row.id,
      clerkOrgId: row.clerkOrgId,
      provider: row.provider,
      status: row.status,
      externalTenantId: row.externalTenantId,
      lastSyncAt: row.lastSyncAt,
      hasCredentials: Boolean(row.encryptedCredentials),
      lastError: row.lastError,
      createdByUserId: row.createdByUserId,
      updatedByUserId: row.updatedByUserId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
