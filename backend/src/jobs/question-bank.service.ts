import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, QuestionBankItem } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateQuestionBankItemDto,
  QuestionBankItemResponseDto,
  QuestionBankQueryDto,
  UpdateQuestionBankItemDto,
} from './dto/question-bank.dto';

/**
 * Org-scoped CRUD for the reusable interview question bank. Every read/write is
 * filtered on the caller's Clerk org. Writes are audited. Reviewer-only `notes`
 * are stored verbatim and only ever returned to authenticated recruiters.
 */
@Injectable()
export class QuestionBankService {
  private readonly logger = new Logger(QuestionBankService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    clerkOrgId: string,
    createdByUserId: string,
    dto: CreateQuestionBankItemDto,
  ): Promise<QuestionBankItemResponseDto> {
    const item = await this.prisma.questionBankItem.create({
      data: {
        clerkOrgId,
        createdByUserId,
        prompt: dto.prompt.trim(),
        category: dto.category,
        difficulty: dto.difficulty ?? null,
        tags: this.normalizeTags(dto.tags),
        notes: dto.notes?.trim() || null,
      },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId: createdByUserId,
      action: 'question.bank.create',
      targetType: 'QuestionBankItem',
      targetId: item.id,
      metadata: { category: item.category },
    });
    this.logger.log(`Question ${item.id} added to bank in org ${clerkOrgId}`);
    return this.toResponse(item);
  }

  async findAllForOrg(
    clerkOrgId: string,
    query: QuestionBankQueryDto = {},
  ): Promise<QuestionBankItemResponseDto[]> {
    const where: Prisma.QuestionBankItemWhereInput = { clerkOrgId };
    if (query.category) where.category = query.category;
    if (query.search) {
      where.prompt = { contains: query.search, mode: 'insensitive' };
    }
    const rows = await this.prisma.questionBankItem.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async update(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
    dto: UpdateQuestionBankItemDto,
  ): Promise<QuestionBankItemResponseDto> {
    await this.getOwnedOrThrow(id, clerkOrgId);

    const data: Prisma.QuestionBankItemUpdateInput = {};
    if (dto.prompt !== undefined) data.prompt = dto.prompt.trim();
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.difficulty !== undefined) data.difficulty = dto.difficulty;
    if (dto.tags !== undefined) data.tags = this.normalizeTags(dto.tags);
    if (dto.notes !== undefined) data.notes = dto.notes?.trim() || null;

    const updated = await this.prisma.questionBankItem.update({
      where: { id },
      data,
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'question.bank.update',
      targetType: 'QuestionBankItem',
      targetId: updated.id,
      metadata: { category: updated.category },
    });
    return this.toResponse(updated);
  }

  async remove(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<void> {
    await this.getOwnedOrThrow(id, clerkOrgId);
    await this.prisma.questionBankItem.delete({ where: { id } });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'question.bank.delete',
      targetType: 'QuestionBankItem',
      targetId: id,
    });
    this.logger.log(`Question ${id} removed from bank in org ${clerkOrgId}`);
  }

  /** Trim, drop empties, and dedupe tags. */
  private normalizeTags(tags?: string[]): string[] {
    if (!tags) return [];
    const cleaned = tags.map((t) => t.trim()).filter((t) => t.length > 0);
    return Array.from(new Set(cleaned));
  }

  private async getOwnedOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<QuestionBankItem> {
    const item = await this.prisma.questionBankItem.findFirst({
      where: { id, clerkOrgId },
    });
    if (!item) {
      throw new NotFoundException('Question not found');
    }
    return item;
  }

  private toResponse(item: QuestionBankItem): QuestionBankItemResponseDto {
    return {
      id: item.id,
      prompt: item.prompt,
      category: item.category,
      difficulty: item.difficulty,
      tags: item.tags,
      notes: item.notes,
      createdByUserId: item.createdByUserId,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
