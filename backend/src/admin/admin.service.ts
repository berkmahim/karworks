import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InterviewStatus,
  PlatformAdmin,
  PlatformAdminRole,
  Prisma,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AdminMeResponseDto,
  AdminOverviewResponseDto,
  CreatePlatformAdminDto,
  PlatformAdminResponseDto,
  UpdatePlatformAdminDto,
} from './dto/platform-admin.dto';

const PLATFORM_TENANT = 'platform';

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
    return rows.map((row) => this.toResponse(row));
  }

  async createAdmin(
    actorUserId: string,
    dto: CreatePlatformAdminDto,
  ): Promise<PlatformAdminResponseDto> {
    try {
      const row = await this.prisma.platformAdmin.create({
        data: {
          clerkUserId: dto.clerkUserId.trim(),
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
    await this.getOwnedOrThrow(clerkUserId);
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

  private async countOrganizations(): Promise<number> {
    const rows = await this.prisma.orgMember.findMany({
      distinct: ['clerkOrgId'],
      select: { clerkOrgId: true },
    });
    return rows.length;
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

  private toResponse(row: PlatformAdmin): PlatformAdminResponseDto {
    return {
      id: row.id,
      clerkUserId: row.clerkUserId,
      role: row.role,
      email: row.email,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
