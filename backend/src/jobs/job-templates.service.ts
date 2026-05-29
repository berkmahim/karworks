import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { JobTemplate, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateJobTemplateDto,
  JobTemplateResponseDto,
  UpdateJobTemplateDto,
} from './dto/job-template.dto';
import { ScorecardTemplateDto } from './dto/create-job.dto';

/**
 * Org-scoped CRUD for reusable job-posting blueprints. Every read/write filters
 * on the caller's Clerk org so one company can never see another's templates.
 * Writes are audited. Holds no candidate data, so it's safe under RecruiterGuard
 * (no OrgAdminGuard required).
 */
@Injectable()
export class JobTemplatesService {
  private readonly logger = new Logger(JobTemplatesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    clerkOrgId: string,
    createdByUserId: string,
    dto: CreateJobTemplateDto,
  ): Promise<JobTemplateResponseDto> {
    const template = await this.prisma.jobTemplate.create({
      data: {
        clerkOrgId,
        createdByUserId,
        name: dto.name.trim(),
        title: dto.title?.trim() || null,
        description: dto.description?.trim() || null,
        seniority: dto.seniority ?? null,
        stages: dto.stages ?? [],
        discipline: dto.discipline ?? null,
        specialization: dto.specialization ?? null,
        codingLanguage: dto.codingLanguage ?? null,
        language: dto.language?.trim() || null,
        scorecardTemplate:
          dto.scorecardTemplate !== undefined
            ? (dto.scorecardTemplate as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
      },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId: createdByUserId,
      action: 'job.template.create',
      targetType: 'JobTemplate',
      targetId: template.id,
      metadata: { name: template.name },
    });
    this.logger.log(`Job template ${template.id} created in org ${clerkOrgId}`);
    return this.toResponse(template);
  }

  async findAllForOrg(clerkOrgId: string): Promise<JobTemplateResponseDto[]> {
    const rows = await this.prisma.jobTemplate.findMany({
      where: { clerkOrgId },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOneForOrg(
    id: string,
    clerkOrgId: string,
  ): Promise<JobTemplateResponseDto> {
    return this.toResponse(await this.getOwnedOrThrow(id, clerkOrgId));
  }

  async update(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
    dto: UpdateJobTemplateDto,
  ): Promise<JobTemplateResponseDto> {
    await this.getOwnedOrThrow(id, clerkOrgId);

    const data: Prisma.JobTemplateUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.title !== undefined) data.title = dto.title?.trim() || null;
    if (dto.description !== undefined)
      data.description = dto.description?.trim() || null;
    if (dto.seniority !== undefined) data.seniority = dto.seniority;
    if (dto.stages !== undefined) data.stages = dto.stages ?? [];
    if (dto.discipline !== undefined) data.discipline = dto.discipline;
    if (dto.specialization !== undefined)
      data.specialization = dto.specialization;
    if (dto.codingLanguage !== undefined)
      data.codingLanguage = dto.codingLanguage;
    if (dto.language !== undefined)
      data.language = dto.language?.trim() || null;
    if (dto.scorecardTemplate !== undefined) {
      data.scorecardTemplate =
        dto.scorecardTemplate === null
          ? Prisma.JsonNull
          : (dto.scorecardTemplate as unknown as Prisma.InputJsonValue);
    }

    const updated = await this.prisma.jobTemplate.update({
      where: { id },
      data,
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'job.template.update',
      targetType: 'JobTemplate',
      targetId: updated.id,
      metadata: { name: updated.name },
    });
    return this.toResponse(updated);
  }

  async remove(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<void> {
    const template = await this.getOwnedOrThrow(id, clerkOrgId);
    await this.prisma.jobTemplate.delete({ where: { id } });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'job.template.delete',
      targetType: 'JobTemplate',
      targetId: id,
      metadata: { name: template.name },
    });
    this.logger.log(`Job template ${id} deleted from org ${clerkOrgId}`);
  }

  /**
   * Tenant-scoped fetch. A template that belongs to another org is a 404 here,
   * never a 403 — we don't confirm existence across tenants.
   */
  private async getOwnedOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<JobTemplate> {
    const template = await this.prisma.jobTemplate.findFirst({
      where: { id, clerkOrgId },
    });
    if (!template) {
      throw new NotFoundException('Job template not found');
    }
    return template;
  }

  private toResponse(template: JobTemplate): JobTemplateResponseDto {
    return {
      id: template.id,
      name: template.name,
      title: template.title,
      description: template.description,
      seniority: template.seniority,
      stages: template.stages,
      discipline: template.discipline,
      specialization: template.specialization,
      codingLanguage: template.codingLanguage,
      language: template.language,
      scorecardTemplate:
        (template.scorecardTemplate as unknown as ScorecardTemplateDto | null) ??
        null,
      createdByUserId: template.createdByUserId,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }
}
