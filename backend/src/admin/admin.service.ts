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
  OrganizationAccountStatus,
  PlatformAdmin,
  PlatformAdminRole,
  PlatformAdminStatus,
  Prisma,
  RecruiterOrgSettings,
  TranscriptVisibility,
  User,
  UserAccountStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AdminAuthService } from './admin-auth.service';
import { AdminClerkService } from './admin-clerk.service';
import {
  adminAuditActor,
  adminReferenceId,
  type PlatformAdminActor,
} from './admin-actor';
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
  AdminUpdateUserStatusDto,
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
    private readonly adminClerk: AdminClerkService,
    private readonly credits: CreditsService,
  ) {}

  getMe(admin: PlatformAdminActor): AdminMeResponseDto {
    return {
      adminId: admin.adminId,
      email: admin.email,
      role: admin.role,
      source: admin.source,
    };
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
    const dbIds = new Set(rows.map((row) => row.clerkUserId).filter(Boolean));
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
        status: PlatformAdminStatus.ACTIVE,
        email: null,
        authLinked: true,
        invitationId: null,
        invitationSentAt: null,
        invitationAcceptedAt: null,
        suspensionReason: null,
        createdByAdminId: null,
        updatedByAdminId: null,
        createdAt: null,
        updatedAt: null,
      }));
    return [...envAdmins, ...dbAdmins];
  }

  async createAdmin(
    actor: PlatformAdminActor,
    dto: CreatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    const email = this.adminClerk.normalizeEmail(dto.email);
    const existing = await this.prisma.platformAdmin.findUnique({
      where: { email },
    });
    if (existing) {
      throw new ConflictException('That email is already on the admin roster');
    }
    const invitation = await this.adminClerk.createApplicationInvitation({
      email,
      role: dto.role,
      notify: dto.notify ?? true,
    });
    try {
      const row = await this.prisma.platformAdmin.create({
        data: {
          role: dto.role,
          status: PlatformAdminStatus.INVITED,
          email,
          invitationId: invitation.id,
          invitationSentAt: new Date(),
          createdByAdminId: adminReferenceId(actor),
          updatedByAdminId: adminReferenceId(actor),
        },
      });
      void this.audit.record({
        clerkOrgId: PLATFORM_TENANT,
        ...adminAuditActor(actor),
        action: 'admin.roster.create',
        targetType: 'PlatformAdmin',
        targetId: row.id,
        metadata: { role: row.role, email: row.email },
      });
      return this.toResponse(row);
    } catch (error) {
      if (this.isPrismaCode(error, 'P2002')) {
        throw new ConflictException(
          'That email is already on the admin roster',
        );
      }
      throw error;
    }
  }

  async updateAdmin(
    adminId: string,
    actor: PlatformAdminActor,
    dto: UpdatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    const existing = await this.getOwnedOrThrow(adminId);
    // Block demoting away the last super admin (lockout protection).
    if (
      this.removesActiveSuperAdmin(existing, dto) &&
      existing.role === PlatformAdminRole.SUPER_ADMIN
    ) {
      await this.assertNotLastSuperAdmin(adminId);
    }
    const data: Prisma.PlatformAdminUpdateInput = {};
    if (dto.role !== undefined) data.role = dto.role;
    if (dto.email !== undefined) {
      data.email = dto.email ? this.adminClerk.normalizeEmail(dto.email) : null;
    }
    if (dto.status !== undefined) {
      data.status = dto.status;
      if (dto.status === PlatformAdminStatus.SUSPENDED) {
        data.suspendedAt = new Date();
        data.suspensionReason = dto.suspensionReason?.trim() || null;
      } else if (existing.status === PlatformAdminStatus.SUSPENDED) {
        data.suspendedAt = null;
        data.suspensionReason = null;
      }
    }
    data.updatedByAdminId = adminReferenceId(actor);

    const row = await this.prisma.platformAdmin.update({
      where: { id: adminId },
      data,
    });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.roster.update',
      targetType: 'PlatformAdmin',
      targetId: row.id,
      metadata: data as Prisma.InputJsonObject,
    });
    return this.toResponse(row);
  }

  async removeAdmin(adminId: string, actor: PlatformAdminActor): Promise<void> {
    const row = await this.getOwnedOrThrow(adminId);
    if (
      row.role === PlatformAdminRole.SUPER_ADMIN &&
      row.status === PlatformAdminStatus.ACTIVE
    ) {
      await this.assertNotLastSuperAdmin(adminId);
    }
    await this.prisma.platformAdmin.delete({ where: { id: adminId } });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.roster.delete',
      targetType: 'PlatformAdmin',
      targetId: row.id,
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
    actor: PlatformAdminActor,
    dto: AdminAdjustCreditsDto,
  ): Promise<AdminAdjustCreditsResponseDto> {
    await this.assertUserExists(userId);
    const metadata = {
      note: dto.note?.trim() || null,
      actorAdminId: actor.adminId,
      actorEmail: actor.email,
    };
    const actorRef = adminReferenceId(actor);
    const balance =
      dto.amount > 0
        ? await this.credits.grant(userId, dto.amount, {
            reason: CreditTxnReason.ADMIN_ADJUSTMENT,
            referenceType: 'platform-admin',
            referenceId: actorRef,
            metadata,
          })
        : await this.credits.spend(userId, Math.abs(dto.amount), {
            reason: CreditTxnReason.ADMIN_ADJUSTMENT,
            referenceType: 'platform-admin',
            referenceId: actorRef,
            metadata,
          });

    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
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
    actor: PlatformAdminActor,
  ): Promise<AdminUserDetailDto> {
    await this.assertUserExists(userId);
    await this.prisma.user.update({ where: { id: userId }, data: { role } });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.user.role.update',
      targetType: 'User',
      targetId: userId,
      metadata: { role },
    });
    return this.getUserDetail(userId);
  }

  async updateUserStatus(
    userId: string,
    actor: PlatformAdminActor,
    dto: AdminUpdateUserStatusDto,
  ): Promise<AdminUserDetailDto> {
    await this.assertUserExists(userId);
    const suspending = dto.status === UserAccountStatus.SUSPENDED;
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        status: dto.status,
        suspendedAt: suspending ? new Date() : null,
        suspensionReason: suspending ? dto.reason?.trim() || null : null,
        suspendedByAdminId: suspending ? adminReferenceId(actor) : null,
      },
    });
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.user.status.update',
      targetType: 'User',
      targetId: userId,
      metadata: {
        status: dto.status,
        reason: suspending ? dto.reason?.trim() || null : null,
      },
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
          actorAdminId: row.actorAdminId,
          actorEmail: row.actorEmail,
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
      status: row.status,
      suspensionReason: row.suspensionReason,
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
      transcriptVisibility:
        settings?.transcriptVisibility ?? TranscriptVisibility.RECRUITERS,
      exportEnabled: settings?.exportEnabled ?? true,
      requireScorecard: settings?.requireScorecard ?? false,
      status: settings?.status ?? OrganizationAccountStatus.ACTIVE,
      suspensionReason: settings?.suspensionReason ?? null,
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

  private async getOwnedOrThrow(adminId: string): Promise<PlatformAdmin> {
    const row = await this.prisma.platformAdmin.findUnique({
      where: { id: adminId },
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
  private async assertNotLastSuperAdmin(excludeAdminId: string): Promise<void> {
    if (this.adminAuth.envAdminIds().length > 0) return;
    const otherSuperAdmins = await this.prisma.platformAdmin.count({
      where: {
        role: PlatformAdminRole.SUPER_ADMIN,
        status: PlatformAdminStatus.ACTIVE,
        NOT: { id: excludeAdminId },
      },
    });
    if (otherSuperAdmins === 0) {
      throw new BadRequestException(
        'Cannot remove or demote the last super admin. Promote another super ' +
          'admin first, or set ADMIN_USER_IDS.',
      );
    }
  }

  private removesActiveSuperAdmin(
    existing: PlatformAdmin,
    dto: UpdatePlatformAdminDto,
  ): boolean {
    if (
      existing.role !== PlatformAdminRole.SUPER_ADMIN ||
      existing.status !== PlatformAdminStatus.ACTIVE
    ) {
      return false;
    }
    return (
      (dto.role !== undefined && dto.role !== PlatformAdminRole.SUPER_ADMIN) ||
      dto.status === PlatformAdminStatus.SUSPENDED
    );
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
      status: row.status,
      email: row.email,
      authLinked: Boolean(row.clerkUserId),
      invitationId: row.invitationId,
      invitationSentAt: row.invitationSentAt,
      invitationAcceptedAt: row.invitationAcceptedAt,
      suspensionReason: row.suspensionReason,
      createdByAdminId: row.createdByAdminId,
      updatedByAdminId: row.updatedByAdminId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
