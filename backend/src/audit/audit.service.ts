import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { csvCell, toCsvRow } from '../common/csv/csv.util';
import {
  AuditLogListResponseDto,
  AuditLogRowDto,
} from './dto/audit-log-row.dto';
import { ListAuditLogDto } from './dto/list-audit-log.dto';

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 200;
const CSV_HARD_CAP = 5_000;

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    clerkOrgId: string;
    actorUserId: string;
    actorAdminId?: string;
    actorEmail?: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Prisma.InputJsonValue;
  }): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          clerkOrgId: input.clerkOrgId,
          actorUserId: input.actorUserId,
          actorAdminId: input.actorAdminId ?? null,
          actorEmail: input.actorEmail ?? null,
          action: input.action,
          targetType: input.targetType,
          targetId: input.targetId,
          metadata: input.metadata ?? Prisma.JsonNull,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Audit write failed for ${input.action}/${input.targetId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Filtered + paginated audit feed for the recruiter UI.
   *
   * Returns `{ rows, total, page, pageSize }`. `total` is the COUNT of
   * matching rows BEFORE pagination so the UI can render proper page
   * controls.
   *
   * Actor emails are resolved via the local OrgMember snapshot
   * (Clerk webhook-fed). When the actor isn't in the snapshot (e.g. the
   * synthetic `system` actor used by scheduled jobs, or a user whose
   * membership webhook hasn't landed yet), `actorEmail` is `null` — the
   * raw `actorUserId` is still returned so the UI can show *something*.
   */
  async list(
    clerkOrgId: string,
    filters: ListAuditLogDto = {},
  ): Promise<AuditLogListResponseDto> {
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const pageSize = Math.min(
      Math.max(filters.pageSize ?? DEFAULT_PAGE_SIZE, 1),
      MAX_PAGE_SIZE,
    );
    const where = this.buildWhere(clerkOrgId, filters);

    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const actorEmails = await this.resolveActorEmails(
      clerkOrgId,
      rows.map((r) => r.actorUserId),
    );

    return {
      rows: rows.map((row): AuditLogRowDto => this.toRowDto(row, actorEmails)),
      total,
      page,
      pageSize,
    };
  }

  /**
   * Render the filtered audit feed as CSV for download. Honors every
   * filter (so a recruiter can ask "give me all candidate exports in
   * March") but ignores pagination and reads up to `CSV_HARD_CAP` rows
   * so a runaway export can't blow memory. Recorded as a meta audit
   * event so the export itself is traceable.
   */
  async exportCsv(
    clerkOrgId: string,
    actorUserId: string,
    filters: ListAuditLogDto = {},
  ): Promise<string> {
    const where = this.buildWhere(clerkOrgId, filters);
    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: CSV_HARD_CAP,
    });
    const actorEmails = await this.resolveActorEmails(
      clerkOrgId,
      rows.map((r) => r.actorUserId),
    );

    void this.record({
      clerkOrgId,
      actorUserId,
      action: 'audit.export.csv',
      targetType: 'AuditExport',
      targetId: clerkOrgId,
      metadata: {
        count: rows.length,
        filters: this.filterMetadata(filters),
      },
    });

    const header = [
      'createdAt',
      'action',
      'actorUserId',
      'actorAdminId',
      'actorEmail',
      'resolvedOrgActorEmail',
      'targetType',
      'targetId',
      'metadata',
    ];
    return [
      header.map(csvCell).join(','),
      ...rows.map((row) =>
        toCsvRow([
          row.createdAt.toISOString(),
          row.action,
          row.actorUserId,
          row.actorAdminId ?? '',
          row.actorEmail ?? '',
          actorEmails.get(row.actorUserId) ?? '',
          row.targetType,
          row.targetId,
          row.metadata !== null && row.metadata !== undefined
            ? JSON.stringify(row.metadata)
            : '',
        ]),
      ),
    ].join('\n');
  }

  private buildWhere(
    clerkOrgId: string,
    filters: ListAuditLogDto,
  ): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = { clerkOrgId };
    if (filters.action) where.action = filters.action;
    if (filters.actorUserId) where.actorUserId = filters.actorUserId;
    if (filters.targetType) where.targetType = filters.targetType;
    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) where.createdAt.gte = new Date(filters.from);
      if (filters.to) where.createdAt.lte = new Date(filters.to);
    }
    if (filters.search) {
      const term = filters.search;
      where.OR = [
        { action: { contains: term, mode: 'insensitive' } },
        { targetType: { contains: term, mode: 'insensitive' } },
        { targetId: { contains: term, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  private async resolveActorEmails(
    clerkOrgId: string,
    actorUserIds: string[],
  ): Promise<Map<string, string>> {
    // Skip the synthetic 'system' actor and dedupe — common in a page of
    // 50 rows where the same recruiter performed every action.
    const real = Array.from(
      new Set(actorUserIds.filter((id) => id && id !== 'system')),
    );
    if (real.length === 0) return new Map();
    const members = await this.prisma.orgMember.findMany({
      where: {
        clerkOrgId,
        clerkUserId: { in: real },
      },
      select: { clerkUserId: true, email: true },
    });
    const map = new Map<string, string>();
    for (const m of members) {
      if (m.email) map.set(m.clerkUserId, m.email);
    }
    return map;
  }

  private toRowDto(
    row: {
      id: string;
      actorUserId: string;
      actorAdminId: string | null;
      actorEmail: string | null;
      action: string;
      targetType: string;
      targetId: string;
      metadata: Prisma.JsonValue;
      createdAt: Date;
    },
    actorEmails: Map<string, string>,
  ): AuditLogRowDto {
    return {
      id: row.id,
      actorUserId: row.actorUserId,
      actorEmail: row.actorEmail ?? actorEmails.get(row.actorUserId) ?? null,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      metadata: row.metadata,
      createdAt: row.createdAt,
      actorAdminId: row.actorAdminId,
    };
  }

  /** Strip empty values so the audit metadata stays compact. */
  private filterMetadata(
    filters: ListAuditLogDto,
  ): Record<string, string | number> {
    const out: Record<string, string | number> = {};
    if (filters.action) out.action = filters.action;
    if (filters.actorUserId) out.actorUserId = filters.actorUserId;
    if (filters.targetType) out.targetType = filters.targetType;
    if (filters.search) out.search = filters.search;
    if (filters.from) out.from = filters.from;
    if (filters.to) out.to = filters.to;
    return out;
  }
}
