import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreditTxnReason,
  CreditTransaction,
  InterviewStatus,
  PlatformAdmin,
  PlatformAdminRole,
  Prisma,
  RecruiterOrgSettings,
  User,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AdminAuthService } from './admin-auth.service';
import { CreditsService } from '../credits/credits.service';
import { ListAuditLogDto } from '../audit/dto/list-audit-log.dto';
import {
  AuditLogListResponseDto,
  AuditLogRowDto,
} from '../audit/dto/audit-log-row.dto';
import {
  AdminMeResponseDto,
  AdminOverviewResponseDto,
  CreatePlatformAdminDto,
  PlatformAdminResponseDto,
  UpdatePlatformAdminDto,
} from './dto/platform-admin.dto';
import {
  AdminAdjustCreditsDto,
  AdminAdjustCreditsResponseDto,
  AdminCreditTransactionDto,
  AdminOrgDetailDto,
  AdminOrgMemberDto,
  AdminOrgRowDto,
  AdminUserDetailDto,
  AdminUserListResponseDto,
  AdminUserRowDto,
  AdminListUsersQueryDto,
} from './dto/admin-core.dto';

const PLATFORM_TENANT = 'platform';
const DEFAULT_PAGE_SIZE = 25;
const MAX_AUDIT_PAGE_SIZE = 200;

/**
 * Platform-admin read models and roster mutations. This service intentionally
 * stays separate from recruiter/candidate services so platform operators do
 * not inherit tenant-scoped assumptions by accident.
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly adminAuth: AdminAuthService,
    private readonly credits: CreditsService,
  ) {}

  getMe(
    clerkUserId: string,
    admin: { role: PlatformAdminRole; source: 'db' | 'env' },
  ): AdminMeResponseDto {
    return { clerkUserId, role: admin.role, source: admin.source };
  }

  async overview(): Promise<AdminOverviewResponseDto> {
    const [
      totalUsers,
      candidateUsers,
      recruiterUsers,
      organizations,
      jobPostings,
      interviews,
      completedInterviews,
      flaggedInterviews,
      activeCoupons,
      platformAdmins,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: UserRole.CANDIDATE } }),
      this.prisma.user.count({ where: { role: UserRole.RECRUITER } }),
      this.countOrganizations(),
      this.prisma.jobPosting.count(),
      this.prisma.interview.count(),
      this.prisma.interview.count({
        where: { status: InterviewStatus.COMPLETED },
      }),
      this.prisma.interview.count({ where: { flagged: true } }),
      this.prisma.coupon.count({ where: { active: true } }),
      this.prisma.platformAdmin.count(),
    ]);

    return {
      totalUsers,
      candidateUsers,
      recruiterUsers,
      organizations,
      jobPostings,
      interviews,
      completedInterviews,
      flaggedInterviews,
      activeCoupons,
      platformAdmins,
    };
  }

  async listAdmins(): Promise<PlatformAdminResponseDto[]> {
    const rows = await this.prisma.platformAdmin.findMany({
      orderBy: [{ role: 'asc' }, { updatedAt: 'desc' }],
    });
    const dbIds = new Set(rows.map((row) => row.clerkUserId));
    const dbAdmins = rows.map((row) => this.toResponse(row, 'db'));
    // Surface break-glass env admins (read-only) so operators see the full
    // access list. Env ids are blocked from getting a DB row at create time,
    // so the `!dbIds.has` filter is just defence-in-depth.
    const envAdmins: PlatformAdminResponseDto[] = this.adminAuth
      .envAdminIds()
      .filter((clerkUserId) => !dbIds.has(clerkUserId))
      .map((clerkUserId) => ({
        id: null,
        clerkUserId,
        source: 'env' as const,
        role: PlatformAdminRole.SUPER_ADMIN,
        email: null,
        createdBy: null,
        createdAt: null,
        updatedAt: null,
      }));
    return [...envAdmins, ...dbAdmins];
  }

  async createAdmin(
    actorUserId: string,
    dto: CreatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    const clerkUserId = dto.clerkUserId.trim();
    // An env-bootstrap admin is already a SUPER_ADMIN via ADMIN_USER_IDS; a DB
    // row would be silently shadowed by the env check in the resolver.
    if (this.adminAuth.isEnvAdmin(clerkUserId)) {
      throw new ConflictException(
        'That user is a bootstrap admin managed via ADMIN_USER_IDS.',
      );
    }
    try {
      const row = await this.prisma.platformAdmin.create({
        data: {
          clerkUserId,
          role: dto.role,
          email: dto.email?.trim() ?? null,
          createdBy: actorUserId,
        },
      });
      void this.audit.record({
        clerkOrgId: PLATFORM_TENANT,
        actorUserId,
        action: 'admin.roster.create',
        targetType: 'PlatformAdmin',
        targetId: row.clerkUserId,
        metadata: { role: row.role, email: row.email },
      });
      return this.toResponse(row);
    } catch (error) {
      if (this.isPrismaCode(error, 'P2002')) {
        throw new ConflictException('That Clerk user is already an admin');
      }
      throw error;
    }
  }

  async updateAdmin(
    clerkUserId: string,
    actorUserId: string,
    dto: UpdatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    const existing = await this.getOwnedOrThrow(clerkUserId);
    // Block demoting away the last super admin (lockout protection).
    if (
      dto.role !== undefined &&
      dto.role !== PlatformAdminRole.SUPER_ADMIN &&
      existing.role === PlatformAdminRole.SUPER_ADMIN
    ) {
      await this.assertNotLastSuperAdmin(clerkUserId);
    }
    const data: Prisma.PlatformAdminUpdateInput = {};
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.email !== undefined) data.email = dto.email?.trim() || null;

    const row = await this.prisma.platformAdmin.update({
      where: { clerkUserId },
      data,
    });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      actorUserId,
      action: 'admin.roster.update',
      targetType: 'PlatformAdmin',
      targetId: row.clerkUserId,
      metadata: data as Prisma.InputJsonObject,
    });
    return this.toResponse(row);
  }

  async removeAdmin(clerkUserId: string, actorUserId: string): Promise<void> {
    const row = await this.getOwnedOrThrow(clerkUserId);
    if (row.role === PlatformAdminRole.SUPER_ADMIN) {
      await this.assertNotLastSuperAdmin(clerkUserId);
    }
    await this.prisma.platformAdmin.delete({ where: { clerkUserId } });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      actorUserId,
      action: 'admin.roster.delete',
      targetType: 'PlatformAdmin',
      targetId: row.clerkUserId,
      metadata: { role: row.role, email: row.email },
    });
  }

  async listUsers(
    query: AdminListUsersQueryDto = {},
  ): Promise<AdminUserListResponseDto> {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(
      Math.max(query.pageSize ?? DEFAULT_PAGE_SIZE, 1),
      100,
    );
    const where = this.buildUserWhere(query);
    const [total, rows] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          creditAccount: { select: { balance: true } },
          _count: { select: { interviews: true, jobPostings: true } },
        },
      }),
    ]);
    return {
      rows: rows.map((row) => this.toUserRow(row)),
      total,
      page,
      pageSize,
    };
  }

  async getUserDetail(userId: string): Promise<AdminUserDetailDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        creditAccount: {
          include: {
            transactions: {
              orderBy: { createdAt: 'desc' },
              take: 10,
            },
          },
        },
        _count: {
          select: {
            interviews: true,
            jobPostings: true,
            sequentialInterviews: true,
          },
        },
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const completedInterviewCount = await this.prisma.interview.count({
      where: { candidateId: userId, status: InterviewStatus.COMPLETED },
    });
    return {
      ...this.toUserRow(user),
      targetRole: user.targetRole,
      techStack: user.techStack,
      experienceLevel: user.experienceLevel,
      githubUrl: user.githubUrl,
      resumeUrl: user.resumeUrl,
      completedInterviewCount,
      sequentialInterviewCount: user._count.sequentialInterviews,
      recentCreditTransactions: (user.creditAccount?.transactions ?? []).map(
        (txn) => this.toCreditTransaction(txn),
      ),
    };
  }

  async adjustUserCredits(
    userId: string,
    actorUserId: string,
    dto: AdminAdjustCreditsDto,
  ): Promise<AdminAdjustCreditsResponseDto> {
    await this.assertUserExists(userId);
    const metadata = {
      note: dto.note?.trim() || null,
      actorUserId,
    };
    const balance =
      dto.amount > 0
        ? await this.credits.grant(userId, dto.amount, {
            reason: CreditTxnReason.ADMIN_ADJUSTMENT,
            referenceType: 'platform-admin',
            referenceId: actorUserId,
            metadata,
          })
        : await this.credits.spend(userId, Math.abs(dto.amount), {
            reason: CreditTxnReason.ADMIN_ADJUSTMENT,
            referenceType: 'platform-admin',
            referenceId: actorUserId,
            metadata,
          });

    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      actorUserId,
      action: 'admin.credits.adjust',
      targetType: 'User',
      targetId: userId,
      metadata: {
        amount: dto.amount,
        balance,
        note: metadata.note,
      },
    });
    return { userId, balance };
  }

  async updateUserRole(
    userId: string,
    role: UserRole,
    actorUserId: string,
  ): Promise<AdminUserDetailDto> {
    await this.assertUserExists(userId);
    await this.prisma.user.update({ where: { id: userId }, data: { role } });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      actorUserId,
      action: 'admin.user.role.update',
      targetType: 'User',
      targetId: userId,
      metadata: { role },
    });
    return this.getUserDetail(userId);
  }

  async listOrganizations(): Promise<AdminOrgRowDto[]> {
    const [members, settings, jobs] = await Promise.all([
      this.prisma.orgMember.findMany(),
      this.prisma.recruiterOrgSettings.findMany(),
      this.prisma.jobPosting.groupBy({
        by: ['clerkOrgId'],
        _count: { id: true },
      }),
    ]);
    const settingsByOrg = new Map(settings.map((row) => [row.clerkOrgId, row]));
    const jobsByOrg = new Map(
      jobs.map((row) => [row.clerkOrgId, row._count.id]),
    );
    return this.buildOrgRows(members, settingsByOrg, jobsByOrg).sort((a, b) =>
      a.clerkOrgId.localeCompare(b.clerkOrgId),
    );
  }

  async getOrganization(clerkOrgId: string): Promise<AdminOrgDetailDto> {
    const [members, settings, jobPostingCount] = await Promise.all([
      this.prisma.orgMember.findMany({
        where: { clerkOrgId },
        orderBy: [{ role: 'asc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.recruiterOrgSettings.findUnique({
        where: { clerkOrgId },
      }),
      this.prisma.jobPosting.count({ where: { clerkOrgId } }),
    ]);
    if (!settings && members.length === 0 && jobPostingCount === 0) {
      throw new NotFoundException('Organization not found');
    }
    const row = this.buildOrgRow(
      clerkOrgId,
      members,
      settings,
      jobPostingCount,
    );
    return {
      ...row,
      members: members.map(
        (member): AdminOrgMemberDto => ({
          clerkUserId: member.clerkUserId,
          role: member.role,
          email: member.email,
          createdAt: member.createdAt,
          updatedAt: member.updatedAt,
        }),
      ),
    };
  }

  async listPlatformAudit(
    filters: ListAuditLogDto = {},
  ): Promise<AuditLogListResponseDto> {
    const page = filters.page && filters.page > 0 ? filters.page : 1;
    const pageSize = Math.min(
      Math.max(filters.pageSize ?? 50, 1),
      MAX_AUDIT_PAGE_SIZE,
    );
    const where = this.buildAuditWhere(filters);
    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      rows: rows.map(
        (row): AuditLogRowDto => ({
          id: row.id,
          actorUserId: row.actorUserId,
          actorEmail: null,
          action: row.action,
          targetType: row.targetType,
          targetId: row.targetId,
          metadata: row.metadata,
          createdAt: row.createdAt,
        }),
      ),
      total,
      page,
      pageSize,
    };
  }

  private async countOrganizations(): Promise<number> {
    const rows = await this.prisma.orgMember.findMany({
      distinct: ['clerkOrgId'],
      select: { clerkOrgId: true },
    });
    return rows.length;
  }

  private buildUserWhere(query: AdminListUsersQueryDto): Prisma.UserWhereInput {
    const where: Prisma.UserWhereInput = {};
    if (query.role) where.role = query.role;
    const search = query.search?.trim();
    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  private buildAuditWhere(filters: ListAuditLogDto): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {};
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
        { clerkOrgId: { contains: term, mode: 'insensitive' } },
        { actorUserId: { contains: term, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  private async assertUserExists(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private toUserRow(
    row: User & {
      creditAccount?: { balance: number } | null;
      _count: { interviews: number; jobPostings: number };
    },
  ): AdminUserRowDto {
    return {
      id: row.id,
      email: row.email,
      role: row.role,
      anonymizedAt: row.anonymizedAt,
      creditBalance: row.creditAccount?.balance ?? 0,
      interviewCount: row._count.interviews,
      jobPostingCount: row._count.jobPostings,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toCreditTransaction(
    txn: CreditTransaction,
  ): AdminCreditTransactionDto {
    return {
      id: txn.id,
      amount: txn.amount,
      reason: txn.reason,
      balanceAfter: txn.balanceAfter,
      referenceType: txn.referenceType,
      referenceId: txn.referenceId,
      createdAt: txn.createdAt,
    };
  }

  private buildOrgRows(
    members: {
      clerkOrgId: string;
      role: string;
    }[],
    settingsByOrg: Map<string, RecruiterOrgSettings>,
    jobsByOrg: Map<string, number>,
  ): AdminOrgRowDto[] {
    const orgIds = new Set<string>([
      ...members.map((member) => member.clerkOrgId),
      ...settingsByOrg.keys(),
      ...jobsByOrg.keys(),
    ]);
    return [...orgIds].map((clerkOrgId) =>
      this.buildOrgRow(
        clerkOrgId,
        members.filter((member) => member.clerkOrgId === clerkOrgId),
        settingsByOrg.get(clerkOrgId) ?? null,
        jobsByOrg.get(clerkOrgId) ?? 0,
      ),
    );
  }

  private buildOrgRow(
    clerkOrgId: string,
    members: { role: string }[],
    settings: RecruiterOrgSettings | null,
    jobPostingCount: number,
  ): AdminOrgRowDto {
    return {
      clerkOrgId,
      memberCount: members.length,
      orgAdminCount: members.filter((member) => member.role === 'org:admin')
        .length,
      jobPostingCount,
      seatLimit: settings?.seatLimit ?? null,
      retentionDays: settings?.retentionDays ?? null,
    };
  }

  private isPrismaCode(error: unknown, code: string): boolean {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === code
    ) {
      return true;
    }
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === code
    );
  }

  private async getOwnedOrThrow(clerkUserId: string): Promise<PlatformAdmin> {
    const row = await this.prisma.platformAdmin.findUnique({
      where: { clerkUserId },
    });
    if (!row) {
      throw new NotFoundException('Platform admin not found');
    }
    return row;
  }

  /**
   * Guards against locking everyone out of admin writes. Safe when an
   * `ADMIN_USER_IDS` bootstrap exists (those are always SUPER_ADMIN); otherwise
   * at least one OTHER DB super admin must remain.
   */
  private async assertNotLastSuperAdmin(
    excludeClerkUserId: string,
  ): Promise<void> {
    if (this.adminAuth.envAdminIds().length > 0) return;
    const otherSuperAdmins = await this.prisma.platformAdmin.count({
      where: {
        role: PlatformAdminRole.SUPER_ADMIN,
        NOT: { clerkUserId: excludeClerkUserId },
      },
    });
    if (otherSuperAdmins === 0) {
      throw new BadRequestException(
        'Cannot remove or demote the last super admin. Promote another super ' +
          'admin first, or set ADMIN_USER_IDS.',
      );
    }
  }

  private toResponse(
    row: PlatformAdmin,
    source: 'db' | 'env' = 'db',
  ): PlatformAdminResponseDto {
    return {
      id: row.id,
      clerkUserId: row.clerkUserId,
      source,
      role: row.role,
      email: row.email,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
