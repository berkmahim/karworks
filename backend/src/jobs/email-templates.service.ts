import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  EmailTemplate,
  Prisma,
  RecruiterCommunicationType,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateEmailTemplateDto,
  EmailTemplateResponseDto,
  RenderedEmailTemplateDto,
  UpdateEmailTemplateDto,
} from './dto/email-template.dto';

/**
 * Org-scoped CRUD and rendering for reusable recruiter email templates.
 * Templates contain only recruiter-authored copy, so RecruiterGuard is enough;
 * every method still scopes by Clerk org and cross-tenant reads return 404.
 */
@Injectable()
export class EmailTemplatesService {
  private readonly logger = new Logger(EmailTemplatesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    clerkOrgId: string,
    createdByUserId: string,
    dto: CreateEmailTemplateDto,
  ): Promise<EmailTemplateResponseDto> {
    const createArgs: Prisma.EmailTemplateCreateArgs = {
      data: {
        clerkOrgId,
        createdByUserId,
        type: dto.type,
        name: dto.name.trim(),
        subject: dto.subject.trim(),
        body: dto.body.trim(),
        isDefault: dto.isDefault ?? false,
      },
    };

    const template = dto.isDefault
      ? await this.prisma.$transaction(async (tx) => {
          await tx.emailTemplate.updateMany({
            where: { clerkOrgId, type: dto.type, isDefault: true },
            data: { isDefault: false },
          });
          return tx.emailTemplate.create(createArgs);
        })
      : await this.prisma.emailTemplate.create(createArgs);

    void this.audit.record({
      clerkOrgId,
      actorUserId: createdByUserId,
      action: 'email.template.create',
      targetType: 'EmailTemplate',
      targetId: template.id,
      metadata: { name: template.name, type: template.type },
    });
    this.logger.log(
      `Email template ${template.id} created in org ${clerkOrgId}`,
    );
    return this.toResponse(template);
  }

  async findAllForOrg(clerkOrgId: string): Promise<EmailTemplateResponseDto[]> {
    const rows = await this.prisma.emailTemplate.findMany({
      where: { clerkOrgId },
      orderBy: [{ type: 'asc' }, { updatedAt: 'desc' }],
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOneForOrg(
    id: string,
    clerkOrgId: string,
  ): Promise<EmailTemplateResponseDto> {
    return this.toResponse(await this.getOwnedOrThrow(id, clerkOrgId));
  }

  async update(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
    dto: UpdateEmailTemplateDto,
  ): Promise<EmailTemplateResponseDto> {
    const existing = await this.getOwnedOrThrow(id, clerkOrgId);
    const data: Prisma.EmailTemplateUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.subject !== undefined) data.subject = dto.subject.trim();
    if (dto.body !== undefined) data.body = dto.body.trim();
    if (dto.isDefault !== undefined) data.isDefault = dto.isDefault;

    const updated =
      dto.isDefault === true
        ? await this.prisma.$transaction(async (tx) => {
            await tx.emailTemplate.updateMany({
              where: {
                clerkOrgId,
                type: existing.type,
                isDefault: true,
                id: { not: id },
              },
              data: { isDefault: false },
            });
            return tx.emailTemplate.update({ where: { id }, data });
          })
        : await this.prisma.emailTemplate.update({ where: { id }, data });

    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'email.template.update',
      targetType: 'EmailTemplate',
      targetId: updated.id,
      metadata: { name: updated.name, type: updated.type },
    });
    return this.toResponse(updated);
  }

  async remove(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<void> {
    const template = await this.getOwnedOrThrow(id, clerkOrgId);
    await this.prisma.emailTemplate.delete({ where: { id } });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'email.template.delete',
      targetType: 'EmailTemplate',
      targetId: id,
      metadata: { name: template.name, type: template.type },
    });
    this.logger.log(`Email template ${id} deleted from org ${clerkOrgId}`);
  }

  async getDefaultForType(
    clerkOrgId: string,
    type: RecruiterCommunicationType,
  ): Promise<EmailTemplate | null> {
    return this.prisma.emailTemplate.findFirst({
      where: { clerkOrgId, type, isDefault: true },
    });
  }

  /**
   * Render a plain-text template by substituting documented `{{token}}` values.
   * Unknown tokens intentionally become an empty string so they never leak to
   * candidates as raw template syntax.
   */
  render(
    template: Pick<EmailTemplate, 'subject' | 'body'>,
    vars: Record<string, string>,
  ): RenderedEmailTemplateDto {
    const interpolate = (text: string) =>
      text.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => vars[key] ?? '');
    return {
      subject: interpolate(template.subject),
      body: interpolate(template.body),
    };
  }

  /**
   * Tenant-scoped fetch. A template owned by another organization is a 404, not
   * a 403, so we do not confirm foreign resources exist.
   */
  private async getOwnedOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<EmailTemplate> {
    const template = await this.prisma.emailTemplate.findFirst({
      where: { id, clerkOrgId },
    });
    if (!template) {
      throw new NotFoundException('Email template not found');
    }
    return template;
  }

  private toResponse(template: EmailTemplate): EmailTemplateResponseDto {
    return {
      id: template.id,
      clerkOrgId: template.clerkOrgId,
      type: template.type,
      name: template.name,
      subject: template.subject,
      body: template.body,
      isDefault: template.isDefault,
      createdByUserId: template.createdByUserId,
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }
}
