import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  EnterpriseAccount,
  EnterpriseAccountStatus,
  EnterpriseActivityType,
  EnterpriseApprovalStatus,
  EnterpriseTask,
  EnterpriseTaskStatus,
  OrganizationAccountStatus,
  PlatformAdminRole,
  Prisma,
  RecruiterOrgSettings,
  TranscriptVisibility,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { OrgMembersService } from '../org/org-members.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  adminAuditActor,
  adminReferenceId,
  type PlatformAdminActor,
} from './admin-actor';
import {
  CreateEnterpriseAccountDto,
  CreateEnterpriseActivityDto,
  CreateEnterpriseApprovalDto,
  CreateEnterpriseTaskDto,
  DecideEnterpriseApprovalDto,
  EnterpriseAccountDetailDto,
  EnterpriseAccountListResponseDto,
  EnterpriseAccountQueryDto,
  EnterpriseAccountResponseDto,
  EnterpriseActivityResponseDto,
  EnterpriseApprovalResponseDto,
  EnterpriseTaskResponseDto,
  LinkEnterpriseOrgDto,
  UpdateEnterpriseAccountDto,
  UpdateEnterpriseTaskDto,
} from './dto/enterprise.dto';

const DEFAULT_PAGE_SIZE = 25;
const PLATFORM_TENANT = 'platform';

type EnterpriseAccountWithRelations = Prisma.EnterpriseAccountGetPayload<{
  include: {
    tasks: { orderBy: [{ status: 'asc' }, { createdAt: 'asc' }] };
    approvals: { orderBy: [{ createdAt: 'desc' }] };
    activities: { orderBy: { createdAt: 'desc' }; take: 50 };
  };
}>;

type EnterpriseConfigSource = Pick<
  EnterpriseAccount,
  | 'desiredSeatLimit'
  | 'desiredRetentionDays'
  | 'desiredTranscriptVisibility'
  | 'desiredExportEnabled'
  | 'desiredRequireScorecard'
>;

/**
 * Platform-owned enterprise sales and onboarding workflow. The service keeps
 * lead/proposal work, onboarding configuration, approvals, and support handoff
 * in platform-admin-only models so enterprise operations do not leak into
 * tenant-scoped recruiter flows.
 */
@Injectable()
export class EnterpriseService {
  private readonly logger = new Logger(EnterpriseService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly orgMembers: OrgMembersService,
  ) {}

  async listAccounts(
    query: EnterpriseAccountQueryDto = {},
  ): Promise<EnterpriseAccountListResponseDto> {
    const page = this.page(query.page);
    const pageSize = this.pageSize(query.pageSize);
    const where = this.accountWhere(query);
    const [total, rows] = await Promise.all([
      this.prisma.enterpriseAccount.count({ where }),
      this.prisma.enterpriseAccount.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return {
      rows: rows.map((row) => this.toAccountResponse(row)),
      total,
      page,
      pageSize,
    };
  }

  async getAccount(id: string): Promise<EnterpriseAccountDetailDto> {
    const account = await this.findAccountWithRelations(id);
    return this.toAccountDetail(account);
  }

  async createAccount(
    actor: PlatformAdminActor,
    dto: CreateEnterpriseAccountDto,
  ): Promise<EnterpriseAccountDetailDto> {
    this.assertCanCreateAccount(actor);
    const desiredConfig = this.desiredConfigFromDto(dto);
    const account = await this.prisma.enterpriseAccount.create({
      data: {
        companyName: dto.companyName.trim(),
        status: dto.status ?? EnterpriseAccountStatus.LEAD,
        ownerAdminId: this.normalizeNullableString(dto.ownerAdminId),
        clerkOrgId: this.normalizeNullableString(dto.clerkOrgId),
        primaryContactEmail: this.normalizeNullableString(
          dto.primaryContactEmail,
        ),
        primaryContactName: this.normalizeNullableString(
          dto.primaryContactName,
        ),
        notes: this.normalizeNullableString(dto.notes),
        desiredSeatLimit: dto.desiredSeatLimit ?? null,
        desiredRetentionDays: dto.desiredRetentionDays ?? null,
        desiredTranscriptVisibility: dto.desiredTranscriptVisibility ?? null,
        desiredExportEnabled: dto.desiredExportEnabled ?? null,
        desiredRequireScorecard: dto.desiredRequireScorecard ?? null,
        desiredConfig,
        createdByAdminId: adminReferenceId(actor),
        updatedByAdminId: adminReferenceId(actor),
        activities: {
          create: {
            actorAdminId: actor.adminId,
            actorEmail: actor.email,
            type: EnterpriseActivityType.STATUS_CHANGE,
            message: `Enterprise account created as ${dto.status ?? EnterpriseAccountStatus.LEAD}`,
            metadata: { status: dto.status ?? EnterpriseAccountStatus.LEAD },
          },
        },
      },
    });
    this.logger.log(`Enterprise account ${account.id} created`);
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.account.create',
      targetType: 'EnterpriseAccount',
      targetId: account.id,
      metadata: { companyName: account.companyName, status: account.status },
    });
    return this.getAccount(account.id);
  }

  async updateAccount(
    id: string,
    actor: PlatformAdminActor,
    dto: UpdateEnterpriseAccountDto,
  ): Promise<EnterpriseAccountDetailDto> {
    const existing = await this.findAccount(id);
    this.assertCanUpdateAccount(actor, dto);
    if (dto.status && dto.status !== existing.status) {
      this.assertAllowedStatusTransition(existing.status, dto.status);
    }

    const data = this.accountUpdateData(dto, actor);
    const nextDesiredConfig = this.mergeDesiredConfig(existing, dto);
    if (nextDesiredConfig !== undefined) {
      data.desiredConfig = nextDesiredConfig;
    }

    const updated = await this.prisma.enterpriseAccount.update({
      where: { id },
      data,
    });
    const activityType =
      dto.status && dto.status !== existing.status
        ? EnterpriseActivityType.STATUS_CHANGE
        : dto.ownerAdminId !== undefined
          ? EnterpriseActivityType.OWNER_ASSIGNED
          : EnterpriseActivityType.NOTE;
    await this.recordActivity(
      id,
      actor,
      activityType,
      'Enterprise account updated',
      {
        status: dto.status ?? null,
        ownerAdminId: dto.ownerAdminId ?? null,
        changedFields: Object.keys(dto),
      },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.account.update',
      targetType: 'EnterpriseAccount',
      targetId: id,
      metadata: { status: updated.status, changedFields: Object.keys(dto) },
    });
    return this.getAccount(id);
  }

  async createTask(
    accountId: string,
    actor: PlatformAdminActor,
    dto: CreateEnterpriseTaskDto,
  ): Promise<EnterpriseAccountDetailDto> {
    await this.assertAccountExists(accountId);
    this.assertCanManageTask(actor);
    const task = await this.prisma.enterpriseTask.create({
      data: {
        accountId,
        title: dto.title.trim(),
        description: this.normalizeNullableString(dto.description),
        dueAt: this.parseNullableDate(dto.dueAt),
        assignedToAdminId: this.normalizeNullableString(dto.assignedToAdminId),
        createdByAdminId: adminReferenceId(actor),
        updatedByAdminId: adminReferenceId(actor),
      },
    });
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.TASK_CREATE,
      `Task created: ${task.title}`,
      { taskId: task.id },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.task.create',
      targetType: 'EnterpriseTask',
      targetId: task.id,
      metadata: { accountId, title: task.title },
    });
    return this.getAccount(accountId);
  }

  async updateTask(
    accountId: string,
    taskId: string,
    actor: PlatformAdminActor,
    dto: UpdateEnterpriseTaskDto,
  ): Promise<EnterpriseAccountDetailDto> {
    const task = await this.findTask(accountId, taskId);
    this.assertCanManageTask(actor);
    const completing =
      dto.status === EnterpriseTaskStatus.DONE &&
      task.status !== EnterpriseTaskStatus.DONE;
    const reopening =
      dto.status !== undefined &&
      dto.status !== EnterpriseTaskStatus.DONE &&
      task.status === EnterpriseTaskStatus.DONE;
    const updated = await this.prisma.enterpriseTask.update({
      where: { id: taskId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: this.normalizeNullableString(dto.description) }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.dueAt !== undefined
          ? { dueAt: this.parseNullableDate(dto.dueAt) }
          : {}),
        ...(dto.assignedToAdminId !== undefined
          ? {
              assignedToAdminId: this.normalizeNullableString(
                dto.assignedToAdminId,
              ),
            }
          : {}),
        completedAt: completing ? new Date() : reopening ? null : undefined,
        updatedByAdminId: adminReferenceId(actor),
      },
    });
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.TASK_UPDATE,
      `Task updated: ${updated.title}`,
      { taskId: updated.id, status: updated.status },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.task.update',
      targetType: 'EnterpriseTask',
      targetId: taskId,
      metadata: { accountId, status: updated.status },
    });
    return this.getAccount(accountId);
  }

  async createApproval(
    accountId: string,
    actor: PlatformAdminActor,
    dto: CreateEnterpriseApprovalDto,
  ): Promise<EnterpriseAccountDetailDto> {
    await this.assertAccountExists(accountId);
    this.assertCanCreateApproval(actor);
    const approval = await this.prisma.enterpriseApproval.create({
      data: {
        accountId,
        title: dto.title.trim(),
        description: this.normalizeNullableString(dto.description),
        requestedByAdminId: adminReferenceId(actor),
      },
    });
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.APPROVAL_CREATE,
      `Approval requested: ${approval.title}`,
      { approvalId: approval.id },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.approval.create',
      targetType: 'EnterpriseApproval',
      targetId: approval.id,
      metadata: { accountId, title: approval.title },
    });
    return this.getAccount(accountId);
  }

  async decideApproval(
    accountId: string,
    approvalId: string,
    actor: PlatformAdminActor,
    dto: DecideEnterpriseApprovalDto,
  ): Promise<EnterpriseAccountDetailDto> {
    const approval = await this.prisma.enterpriseApproval.findFirst({
      where: { id: approvalId, accountId },
    });
    if (!approval) throw new NotFoundException('Enterprise approval not found');
    this.assertCanDecideApproval(actor);
    if (dto.status === EnterpriseApprovalStatus.PENDING) {
      throw new BadRequestException('Approval decision cannot be PENDING');
    }
    const updated = await this.prisma.enterpriseApproval.update({
      where: { id: approvalId },
      data: {
        status: dto.status,
        decisionNote: this.normalizeNullableString(dto.decisionNote),
        decidedByAdminId: adminReferenceId(actor),
        decidedAt: new Date(),
      },
    });
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.APPROVAL_DECISION,
      `Approval ${updated.status.toLowerCase()}: ${updated.title}`,
      { approvalId: updated.id, status: updated.status },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.approval.decide',
      targetType: 'EnterpriseApproval',
      targetId: approvalId,
      metadata: { accountId, status: updated.status },
    });
    return this.getAccount(accountId);
  }

  async addActivity(
    accountId: string,
    actor: PlatformAdminActor,
    dto: CreateEnterpriseActivityDto,
  ): Promise<EnterpriseAccountDetailDto> {
    await this.assertAccountExists(accountId);
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.NOTE,
      dto.message.trim(),
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.activity.create',
      targetType: 'EnterpriseAccount',
      targetId: accountId,
      metadata: { type: EnterpriseActivityType.NOTE },
    });
    return this.getAccount(accountId);
  }

  async linkOrg(
    accountId: string,
    actor: PlatformAdminActor,
    dto: LinkEnterpriseOrgDto,
  ): Promise<EnterpriseAccountDetailDto> {
    this.assertCanLinkOrg(actor);
    await this.assertAccountExists(accountId);
    const clerkOrgId = dto.clerkOrgId.trim();
    const account = await this.prisma.enterpriseAccount.update({
      where: { id: accountId },
      data: {
        clerkOrgId,
        updatedByAdminId: adminReferenceId(actor),
      },
    });
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.ORG_LINKED,
      `Linked Clerk organization ${clerkOrgId}`,
      { clerkOrgId },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.org.link',
      targetType: 'EnterpriseAccount',
      targetId: account.id,
      metadata: { clerkOrgId },
    });
    return this.getAccount(accountId);
  }

  async applyConfig(
    accountId: string,
    actor: PlatformAdminActor,
  ): Promise<EnterpriseAccountDetailDto> {
    this.assertCanApplyConfig(actor);
    const account = await this.findAccount(accountId);
    if (!account.clerkOrgId) {
      throw new BadRequestException(
        'Link a Clerk organization before applying config',
      );
    }
    const settings = await this.upsertOrgSettingsFromAccount(account, actor);
    const seatsUsed = await this.orgMembers.countForOrg(account.clerkOrgId);
    await this.recordActivity(
      accountId,
      actor,
      EnterpriseActivityType.CONFIG_APPLIED,
      'Desired enterprise configuration applied to organization settings',
      {
        clerkOrgId: settings.clerkOrgId,
        seatLimit: settings.seatLimit,
        seatsUsed,
        retentionDays: settings.retentionDays,
      },
    );
    void this.audit.record({
      clerkOrgId: PLATFORM_TENANT,
      ...adminAuditActor(actor),
      action: 'admin.enterprise.config.apply',
      targetType: 'RecruiterOrgSettings',
      targetId: settings.clerkOrgId,
      metadata: {
        accountId,
        seatLimit: settings.seatLimit,
        retentionDays: settings.retentionDays,
      },
    });
    return this.getAccount(accountId);
  }

  private async findAccount(id: string): Promise<EnterpriseAccount> {
    const account = await this.prisma.enterpriseAccount.findUnique({
      where: { id },
    });
    if (!account) throw new NotFoundException('Enterprise account not found');
    return account;
  }

  private async findAccountWithRelations(
    id: string,
  ): Promise<EnterpriseAccountWithRelations> {
    const account = await this.prisma.enterpriseAccount.findUnique({
      where: { id },
      include: {
        tasks: { orderBy: [{ status: 'asc' }, { createdAt: 'asc' }] },
        approvals: { orderBy: [{ createdAt: 'desc' }] },
        activities: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
    if (!account) throw new NotFoundException('Enterprise account not found');
    return account;
  }

  private async assertAccountExists(id: string): Promise<void> {
    await this.findAccount(id);
  }

  private async findTask(
    accountId: string,
    taskId: string,
  ): Promise<EnterpriseTask> {
    const task = await this.prisma.enterpriseTask.findFirst({
      where: { id: taskId, accountId },
    });
    if (!task) throw new NotFoundException('Enterprise task not found');
    return task;
  }

  private accountWhere(
    query: EnterpriseAccountQueryDto,
  ): Prisma.EnterpriseAccountWhereInput {
    const search = query.search?.trim();
    return {
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { companyName: { contains: search, mode: 'insensitive' } },
              {
                primaryContactEmail: { contains: search, mode: 'insensitive' },
              },
              { primaryContactName: { contains: search, mode: 'insensitive' } },
              { clerkOrgId: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
  }

  private accountUpdateData(
    dto: UpdateEnterpriseAccountDto,
    actor: PlatformAdminActor,
  ): Prisma.EnterpriseAccountUpdateInput {
    return {
      ...(dto.companyName !== undefined
        ? { companyName: dto.companyName.trim() }
        : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.ownerAdminId !== undefined
        ? { ownerAdminId: this.normalizeNullableString(dto.ownerAdminId) }
        : {}),
      ...(dto.clerkOrgId !== undefined
        ? { clerkOrgId: this.normalizeNullableString(dto.clerkOrgId) }
        : {}),
      ...(dto.primaryContactEmail !== undefined
        ? {
            primaryContactEmail: this.normalizeNullableString(
              dto.primaryContactEmail,
            ),
          }
        : {}),
      ...(dto.primaryContactName !== undefined
        ? {
            primaryContactName: this.normalizeNullableString(
              dto.primaryContactName,
            ),
          }
        : {}),
      ...(dto.notes !== undefined
        ? { notes: this.normalizeNullableString(dto.notes) }
        : {}),
      ...(dto.desiredSeatLimit !== undefined
        ? { desiredSeatLimit: dto.desiredSeatLimit }
        : {}),
      ...(dto.desiredRetentionDays !== undefined
        ? { desiredRetentionDays: dto.desiredRetentionDays }
        : {}),
      ...(dto.desiredTranscriptVisibility !== undefined
        ? { desiredTranscriptVisibility: dto.desiredTranscriptVisibility }
        : {}),
      ...(dto.desiredExportEnabled !== undefined
        ? { desiredExportEnabled: dto.desiredExportEnabled }
        : {}),
      ...(dto.desiredRequireScorecard !== undefined
        ? { desiredRequireScorecard: dto.desiredRequireScorecard }
        : {}),
      updatedByAdminId: adminReferenceId(actor),
    };
  }

  private desiredConfigFromDto(
    dto: Partial<
      Pick<
        CreateEnterpriseAccountDto,
        | 'desiredSeatLimit'
        | 'desiredRetentionDays'
        | 'desiredTranscriptVisibility'
        | 'desiredExportEnabled'
        | 'desiredRequireScorecard'
      >
    >,
  ): Prisma.InputJsonObject | undefined {
    const hasConfig =
      dto.desiredSeatLimit !== undefined ||
      dto.desiredRetentionDays !== undefined ||
      dto.desiredTranscriptVisibility !== undefined ||
      dto.desiredExportEnabled !== undefined ||
      dto.desiredRequireScorecard !== undefined;
    if (!hasConfig) return undefined;
    return {
      seatLimit: dto.desiredSeatLimit ?? null,
      retentionDays: dto.desiredRetentionDays ?? null,
      transcriptVisibility: dto.desiredTranscriptVisibility ?? null,
      exportEnabled: dto.desiredExportEnabled ?? null,
      requireScorecard: dto.desiredRequireScorecard ?? null,
    };
  }

  private mergeDesiredConfig(
    existing: EnterpriseConfigSource,
    dto: UpdateEnterpriseAccountDto,
  ): Prisma.InputJsonObject | undefined {
    const patch = this.desiredConfigFromDto(dto);
    if (!patch) return undefined;
    return {
      seatLimit:
        dto.desiredSeatLimit !== undefined
          ? dto.desiredSeatLimit
          : existing.desiredSeatLimit,
      retentionDays:
        dto.desiredRetentionDays !== undefined
          ? dto.desiredRetentionDays
          : existing.desiredRetentionDays,
      transcriptVisibility:
        dto.desiredTranscriptVisibility !== undefined
          ? dto.desiredTranscriptVisibility
          : existing.desiredTranscriptVisibility,
      exportEnabled:
        dto.desiredExportEnabled !== undefined
          ? dto.desiredExportEnabled
          : existing.desiredExportEnabled,
      requireScorecard:
        dto.desiredRequireScorecard !== undefined
          ? dto.desiredRequireScorecard
          : existing.desiredRequireScorecard,
    };
  }

  private async upsertOrgSettingsFromAccount(
    account: EnterpriseAccount,
    actor: PlatformAdminActor,
  ): Promise<RecruiterOrgSettings> {
    const clerkOrgId = account.clerkOrgId;
    if (!clerkOrgId) {
      throw new BadRequestException('Enterprise account is not linked');
    }
    return this.prisma.recruiterOrgSettings.upsert({
      where: { clerkOrgId },
      create: {
        clerkOrgId,
        status: OrganizationAccountStatus.ACTIVE,
        retentionDays: account.desiredRetentionDays ?? 365,
        transcriptVisibility:
          account.desiredTranscriptVisibility ??
          TranscriptVisibility.RECRUITERS,
        exportEnabled: account.desiredExportEnabled ?? true,
        requireScorecard: account.desiredRequireScorecard ?? false,
        seatLimit: account.desiredSeatLimit,
        updatedByUserId: adminReferenceId(actor),
      },
      update: {
        ...(account.desiredRetentionDays !== null
          ? { retentionDays: account.desiredRetentionDays }
          : {}),
        ...(account.desiredTranscriptVisibility !== null
          ? { transcriptVisibility: account.desiredTranscriptVisibility }
          : {}),
        ...(account.desiredExportEnabled !== null
          ? { exportEnabled: account.desiredExportEnabled }
          : {}),
        ...(account.desiredRequireScorecard !== null
          ? { requireScorecard: account.desiredRequireScorecard }
          : {}),
        ...(account.desiredSeatLimit !== null
          ? { seatLimit: account.desiredSeatLimit }
          : {}),
        updatedByUserId: adminReferenceId(actor),
      },
    });
  }

  private async recordActivity(
    accountId: string,
    actor: PlatformAdminActor,
    type: EnterpriseActivityType,
    message: string,
    metadata?: Prisma.InputJsonObject,
  ): Promise<void> {
    await this.prisma.enterpriseActivity.create({
      data: {
        accountId,
        actorAdminId: actor.adminId,
        actorEmail: actor.email,
        type,
        message,
        metadata,
      },
    });
  }

  private assertCanCreateAccount(actor: PlatformAdminActor): void {
    if (
      actor.role !== PlatformAdminRole.SUPER_ADMIN &&
      actor.role !== PlatformAdminRole.SALES
    ) {
      throw new ForbiddenException(
        'Only sales or super admins can create leads',
      );
    }
  }

  private assertCanUpdateAccount(
    actor: PlatformAdminActor,
    dto: UpdateEnterpriseAccountDto,
  ): void {
    if (actor.role === PlatformAdminRole.SUPER_ADMIN) return;
    const configTouched =
      dto.clerkOrgId !== undefined ||
      dto.desiredSeatLimit !== undefined ||
      dto.desiredRetentionDays !== undefined ||
      dto.desiredTranscriptVisibility !== undefined ||
      dto.desiredExportEnabled !== undefined ||
      dto.desiredRequireScorecard !== undefined;
    if (actor.role === PlatformAdminRole.SALES) {
      if (configTouched) {
        throw new ForbiddenException(
          'Sales admins cannot change onboarding configuration',
        );
      }
      const salesStatuses: EnterpriseAccountStatus[] = [
        EnterpriseAccountStatus.LEAD,
        EnterpriseAccountStatus.QUALIFIED,
        EnterpriseAccountStatus.PROPOSAL,
        EnterpriseAccountStatus.CONTRACTING,
        EnterpriseAccountStatus.CLOSED_LOST,
      ];
      if (dto.status && !salesStatuses.includes(dto.status)) {
        throw new ForbiddenException(
          'Sales admins can only manage lead through contracting states',
        );
      }
      return;
    }
    if (actor.role === PlatformAdminRole.OPERATIONS) {
      const operationsStatuses: EnterpriseAccountStatus[] = [
        EnterpriseAccountStatus.CONTRACTING,
        EnterpriseAccountStatus.ONBOARDING,
        EnterpriseAccountStatus.ACTIVE,
        EnterpriseAccountStatus.PAUSED,
        EnterpriseAccountStatus.CHURNED,
      ];
      if (dto.status && !operationsStatuses.includes(dto.status)) {
        throw new ForbiddenException(
          'Operations admins can only manage onboarding and active states',
        );
      }
      return;
    }
    throw new ForbiddenException(
      'Insufficient enterprise workflow permissions',
    );
  }

  private assertCanManageTask(actor: PlatformAdminActor): void {
    if (
      actor.role === PlatformAdminRole.SUPER_ADMIN ||
      actor.role === PlatformAdminRole.OPERATIONS ||
      actor.role === PlatformAdminRole.SALES
    ) {
      return;
    }
    throw new ForbiddenException('Insufficient task permissions');
  }

  private assertCanCreateApproval(actor: PlatformAdminActor): void {
    this.assertCanManageTask(actor);
  }

  private assertCanDecideApproval(actor: PlatformAdminActor): void {
    if (
      actor.role === PlatformAdminRole.SUPER_ADMIN ||
      actor.role === PlatformAdminRole.OPERATIONS
    ) {
      return;
    }
    throw new ForbiddenException(
      'Only operations or super admins can decide approvals',
    );
  }

  private assertCanLinkOrg(actor: PlatformAdminActor): void {
    if (
      actor.role === PlatformAdminRole.SUPER_ADMIN ||
      actor.role === PlatformAdminRole.OPERATIONS
    ) {
      return;
    }
    throw new ForbiddenException(
      'Only operations or super admins can link organizations',
    );
  }

  private assertCanApplyConfig(actor: PlatformAdminActor): void {
    if (
      actor.role === PlatformAdminRole.SUPER_ADMIN ||
      actor.role === PlatformAdminRole.OPERATIONS
    ) {
      return;
    }
    throw new ForbiddenException(
      'Only operations or super admins can apply config',
    );
  }

  private assertAllowedStatusTransition(
    from: EnterpriseAccountStatus,
    to: EnterpriseAccountStatus,
  ): void {
    const allowed: Record<EnterpriseAccountStatus, EnterpriseAccountStatus[]> =
      {
        LEAD: [
          EnterpriseAccountStatus.QUALIFIED,
          EnterpriseAccountStatus.CLOSED_LOST,
        ],
        QUALIFIED: [
          EnterpriseAccountStatus.LEAD,
          EnterpriseAccountStatus.PROPOSAL,
          EnterpriseAccountStatus.CLOSED_LOST,
        ],
        PROPOSAL: [
          EnterpriseAccountStatus.QUALIFIED,
          EnterpriseAccountStatus.CONTRACTING,
          EnterpriseAccountStatus.CLOSED_LOST,
        ],
        CONTRACTING: [
          EnterpriseAccountStatus.PROPOSAL,
          EnterpriseAccountStatus.ONBOARDING,
          EnterpriseAccountStatus.CLOSED_LOST,
        ],
        ONBOARDING: [
          EnterpriseAccountStatus.CONTRACTING,
          EnterpriseAccountStatus.ACTIVE,
          EnterpriseAccountStatus.PAUSED,
        ],
        ACTIVE: [
          EnterpriseAccountStatus.PAUSED,
          EnterpriseAccountStatus.CHURNED,
        ],
        PAUSED: [
          EnterpriseAccountStatus.ACTIVE,
          EnterpriseAccountStatus.CHURNED,
        ],
        CLOSED_LOST: [
          EnterpriseAccountStatus.LEAD,
          EnterpriseAccountStatus.QUALIFIED,
        ],
        CHURNED: [EnterpriseAccountStatus.ACTIVE],
      };
    if (!allowed[from].includes(to)) {
      throw new BadRequestException(
        `Invalid enterprise lifecycle transition ${from} -> ${to}`,
      );
    }
  }

  private toAccountDetail(
    account: EnterpriseAccountWithRelations,
  ): EnterpriseAccountDetailDto {
    return {
      ...this.toAccountResponse(account),
      tasks: account.tasks.map((task) => this.toTaskResponse(task)),
      approvals: account.approvals.map((approval) => ({
        id: approval.id,
        title: approval.title,
        description: approval.description,
        status: approval.status,
        requestedByAdminId: approval.requestedByAdminId,
        decidedByAdminId: approval.decidedByAdminId,
        decisionNote: approval.decisionNote,
        decidedAt: approval.decidedAt,
      })),
      activities: account.activities.map(
        (activity): EnterpriseActivityResponseDto => ({
          id: activity.id,
          actorAdminId: activity.actorAdminId,
          actorEmail: activity.actorEmail,
          type: activity.type,
          message: activity.message,
          metadata: activity.metadata,
          createdAt: activity.createdAt,
        }),
      ),
    };
  }

  private toAccountResponse(
    account: EnterpriseAccount,
  ): EnterpriseAccountResponseDto {
    return {
      id: account.id,
      companyName: account.companyName,
      status: account.status,
      ownerAdminId: account.ownerAdminId,
      clerkOrgId: account.clerkOrgId,
      primaryContactEmail: account.primaryContactEmail,
      primaryContactName: account.primaryContactName,
      notes: account.notes,
      desiredSeatLimit: account.desiredSeatLimit,
      desiredRetentionDays: account.desiredRetentionDays,
      desiredTranscriptVisibility: account.desiredTranscriptVisibility,
      desiredExportEnabled: account.desiredExportEnabled,
      desiredRequireScorecard: account.desiredRequireScorecard,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  private toTaskResponse(task: EnterpriseTask): EnterpriseTaskResponseDto {
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      assignedToAdminId: task.assignedToAdminId,
      dueAt: task.dueAt,
      completedAt: task.completedAt,
    };
  }

  private normalizeNullableString(
    value: string | null | undefined,
  ): string | null {
    if (value === undefined || value === null) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private parseNullableDate(value: string | null | undefined): Date | null {
    const normalized = this.normalizeNullableString(value);
    return normalized ? new Date(normalized) : null;
  }

  private page(page?: number): number {
    return page && page > 0 ? page : 1;
  }

  private pageSize(pageSize?: number): number {
    return Math.min(Math.max(pageSize ?? DEFAULT_PAGE_SIZE, 1), 100);
  }
}
