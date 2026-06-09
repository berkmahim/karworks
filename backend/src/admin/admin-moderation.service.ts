import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { ModerationResultDto } from './dto/moderate-interview.dto';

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

  /**
   * Flag or unflag an interview for review. Unflagging always clears the reason.
   * @throws NotFoundException when the interview id does not exist.
   */
  async setFlag(
    interviewId: string,
    flagged: boolean,
    reason: string | undefined,
    actorUserId: string,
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
      `Interview ${interviewId} ${flagged ? 'flagged' : 'unflagged'} by ${actorUserId}`,
    );

    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      actorUserId,
      action: flagged ? 'admin.moderation.flag' : 'admin.moderation.unflag',
      targetType: 'Interview',
      targetId: interviewId,
      metadata: { reason: flagged ? (reason ?? null) : null },
    });

    return updated;
  }
}
