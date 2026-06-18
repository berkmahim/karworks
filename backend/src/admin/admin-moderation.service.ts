import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  adminAuditActor,
  adminReferenceId,
  type PlatformAdminActor,
} from './admin-actor';
import {
  FlaggedInterviewDto,
  ModerationResultDto,
} from './dto/moderate-interview.dto';

/** Tenant key used for platform-operator audit entries. */
const PLATFORM_TENANT = 'platform';

/**
 * Moderation actions an operator can take on candidate interviews. Currently a
 * soft-flag toggle: it never deletes interview data, it only marks a record for
 * human review and records who did it. This is the writer for `Interview.flagged`
 * that the admin overview's "flagged interviews" KPI reads.
 */
@Injectable()
export class AdminModerationService {
  private readonly logger = new Logger(AdminModerationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Currently-flagged interviews, newest change first. */
  async listFlagged(): Promise<FlaggedInterviewDto[]> {
    const rows = await this.prisma.interview.findMany({
      where: { flagged: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        candidateId: true,
        category: true,
        status: true,
        flagReason: true,
        createdAt: true,
        candidate: { select: { email: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      candidateId: row.candidateId,
      candidateEmail: row.candidate?.email ?? null,
      category: row.category,
      status: row.status,
      flagReason: row.flagReason,
      createdAt: row.createdAt,
    }));
  }

  /**
   * Flag or unflag an interview for review. Unflagging always clears the reason.
   * @throws NotFoundException when the interview id does not exist.
   */
  async setFlag(
    interviewId: string,
    flagged: boolean,
    reason: string | undefined,
    actor: PlatformAdminActor,
  ): Promise<ModerationResultDto> {
    const existing = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }

    const updated = await this.prisma.interview.update({
      where: { id: interviewId },
      data: {
        flagged,
        flagReason: flagged ? (reason ?? null) : null,
      },
      select: { id: true, flagged: true, flagReason: true },
    });

    this.logger.log(
      `Interview ${interviewId} ${flagged ? 'flagged' : 'unflagged'} by ${adminReferenceId(actor)}`,
    );

    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: flagged ? 'admin.moderation.flag' : 'admin.moderation.unflag',
      targetType: 'Interview',
      targetId: interviewId,
      metadata: { reason: flagged ? (reason ?? null) : null },
    });

    return updated;
  }
}
