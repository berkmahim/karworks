import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  AiUsageScenario,
  EnglishMcqQuestion,
  InterviewContentSource,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AiUsageScenarioResponseDto,
  AiUsageScenarioTaskDto,
  CreateAiUsageScenarioDto,
  CreateEnglishMcqQuestionDto,
  EnglishMcqQuestionAuthoringResponseDto,
  UpdateAiUsageScenarioDto,
  UpdateEnglishMcqQuestionDto,
} from './dto/assessment-content.dto';

/**
 * Recruiter authoring service for the two typed assessment catalogs introduced
 * for AI Usage and English Proficiency. Curated global rows remain read-only;
 * this service only creates and mutates org-owned AUTHORED rows.
 */
@Injectable()
export class AssessmentContentService {
  private readonly logger = new Logger(AssessmentContentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createAiUsageScenario(
    clerkOrgId: string,
    createdByUserId: string,
    dto: CreateAiUsageScenarioDto,
  ): Promise<AiUsageScenarioResponseDto> {
    const row = await this.prisma.aiUsageScenario.create({
      data: {
        clerkOrgId,
        createdByUserId,
        source: InterviewContentSource.AUTHORED,
        title: dto.title.trim(),
        brief: dto.brief.trim(),
        kind: dto.kind,
        difficulty: dto.difficulty,
        tasks: this.normalizeTasks(
          dto.tasks,
        ) as unknown as Prisma.InputJsonValue,
      },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId: createdByUserId,
      action: 'assessment.ai_usage.create',
      targetType: 'AiUsageScenario',
      targetId: row.id,
      metadata: { difficulty: row.difficulty, kind: row.kind },
    });
    this.logger.log(
      `AI usage scenario ${row.id} authored in org ${clerkOrgId}`,
    );
    return this.toAiUsageResponse(row);
  }

  async listAiUsageScenarios(
    clerkOrgId: string,
  ): Promise<AiUsageScenarioResponseDto[]> {
    const rows = await this.prisma.aiUsageScenario.findMany({
      where: { clerkOrgId, source: InterviewContentSource.AUTHORED },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toAiUsageResponse(row));
  }

  async updateAiUsageScenario(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
    dto: UpdateAiUsageScenarioDto,
  ): Promise<AiUsageScenarioResponseDto> {
    await this.getOwnedAiUsageScenarioOrThrow(id, clerkOrgId);
    const data: Prisma.AiUsageScenarioUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.brief !== undefined) data.brief = dto.brief.trim();
    if (dto.kind !== undefined) data.kind = dto.kind;
    if (dto.difficulty !== undefined) data.difficulty = dto.difficulty;
    if (dto.tasks !== undefined) {
      data.tasks = this.normalizeTasks(
        dto.tasks,
      ) as unknown as Prisma.InputJsonValue;
    }

    const row = await this.prisma.aiUsageScenario.update({
      where: { id },
      data,
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'assessment.ai_usage.update',
      targetType: 'AiUsageScenario',
      targetId: row.id,
      metadata: { difficulty: row.difficulty, kind: row.kind },
    });
    return this.toAiUsageResponse(row);
  }

  async removeAiUsageScenario(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<void> {
    await this.getOwnedAiUsageScenarioOrThrow(id, clerkOrgId);
    await this.prisma.aiUsageScenario.delete({ where: { id } });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'assessment.ai_usage.delete',
      targetType: 'AiUsageScenario',
      targetId: id,
    });
    this.logger.log(`AI usage scenario ${id} deleted in org ${clerkOrgId}`);
  }

  async createEnglishMcqQuestion(
    clerkOrgId: string,
    createdByUserId: string,
    dto: CreateEnglishMcqQuestionDto,
  ): Promise<EnglishMcqQuestionAuthoringResponseDto> {
    const options = this.normalizeOptions(dto.options);
    this.assertCorrectIndex(dto.correctIndex, options);
    const row = await this.prisma.englishMcqQuestion.create({
      data: {
        clerkOrgId,
        createdByUserId,
        source: InterviewContentSource.AUTHORED,
        prompt: dto.prompt.trim(),
        options,
        correctIndex: dto.correctIndex,
        skill: dto.skill?.trim() || null,
        difficulty: dto.difficulty ?? null,
      },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId: createdByUserId,
      action: 'assessment.english_mcq.create',
      targetType: 'EnglishMcqQuestion',
      targetId: row.id,
      metadata: { difficulty: row.difficulty, skill: row.skill },
    });
    this.logger.log(`English MCQ ${row.id} authored in org ${clerkOrgId}`);
    return this.toEnglishResponse(row);
  }

  async listEnglishMcqQuestions(
    clerkOrgId: string,
  ): Promise<EnglishMcqQuestionAuthoringResponseDto[]> {
    const rows = await this.prisma.englishMcqQuestion.findMany({
      where: { clerkOrgId, source: InterviewContentSource.AUTHORED },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toEnglishResponse(row));
  }

  async updateEnglishMcqQuestion(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
    dto: UpdateEnglishMcqQuestionDto,
  ): Promise<EnglishMcqQuestionAuthoringResponseDto> {
    const existing = await this.getOwnedEnglishQuestionOrThrow(id, clerkOrgId);
    const nextOptions =
      dto.options !== undefined
        ? this.normalizeOptions(dto.options)
        : existing.options;
    const nextCorrectIndex = dto.correctIndex ?? existing.correctIndex;
    this.assertCorrectIndex(nextCorrectIndex, nextOptions);

    const data: Prisma.EnglishMcqQuestionUpdateInput = {};
    if (dto.prompt !== undefined) data.prompt = dto.prompt.trim();
    if (dto.options !== undefined) data.options = nextOptions;
    if (dto.correctIndex !== undefined) data.correctIndex = dto.correctIndex;
    if (dto.skill !== undefined) data.skill = dto.skill?.trim() || null;
    if (dto.difficulty !== undefined) data.difficulty = dto.difficulty;

    const row = await this.prisma.englishMcqQuestion.update({
      where: { id },
      data,
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'assessment.english_mcq.update',
      targetType: 'EnglishMcqQuestion',
      targetId: row.id,
      metadata: { difficulty: row.difficulty, skill: row.skill },
    });
    return this.toEnglishResponse(row);
  }

  async removeEnglishMcqQuestion(
    id: string,
    clerkOrgId: string,
    actorUserId: string,
  ): Promise<void> {
    await this.getOwnedEnglishQuestionOrThrow(id, clerkOrgId);
    await this.prisma.englishMcqQuestion.delete({ where: { id } });
    void this.audit.record({
      clerkOrgId,
      actorUserId,
      action: 'assessment.english_mcq.delete',
      targetType: 'EnglishMcqQuestion',
      targetId: id,
    });
    this.logger.log(`English MCQ ${id} deleted in org ${clerkOrgId}`);
  }

  private normalizeTasks(
    tasks: AiUsageScenarioTaskDto[],
  ): AiUsageScenarioTaskDto[] {
    const seen = new Set<string>();
    return tasks.map((task, index) => {
      const fallbackId = `task-${index + 1}`;
      const requestedId = task.id.trim() || fallbackId;
      const uniqueId = seen.has(requestedId)
        ? `${requestedId}-${index + 1}`
        : requestedId;
      seen.add(uniqueId);
      return {
        id: uniqueId,
        prompt: task.prompt.trim(),
      };
    });
  }

  private normalizeOptions(options: string[]): string[] {
    return options.map((option) => option.trim());
  }

  private assertCorrectIndex(correctIndex: number, options: string[]): void {
    if (correctIndex >= options.length) {
      throw new BadRequestException(
        'correctIndex must point to an existing option',
      );
    }
  }

  private async getOwnedAiUsageScenarioOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<AiUsageScenario> {
    const row = await this.prisma.aiUsageScenario.findFirst({
      where: { id, clerkOrgId, source: InterviewContentSource.AUTHORED },
    });
    if (!row) {
      throw new NotFoundException('AI usage scenario not found');
    }
    return row;
  }

  private async getOwnedEnglishQuestionOrThrow(
    id: string,
    clerkOrgId: string,
  ): Promise<EnglishMcqQuestion> {
    const row = await this.prisma.englishMcqQuestion.findFirst({
      where: { id, clerkOrgId, source: InterviewContentSource.AUTHORED },
    });
    if (!row) {
      throw new NotFoundException('English MCQ question not found');
    }
    return row;
  }

  private toAiUsageResponse(row: AiUsageScenario): AiUsageScenarioResponseDto {
    return {
      id: row.id,
      clerkOrgId: row.clerkOrgId,
      createdByUserId: row.createdByUserId,
      title: row.title,
      brief: row.brief,
      kind: row.kind,
      difficulty: row.difficulty,
      tasks: this.coerceTasks(row.tasks),
      source: row.source,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toEnglishResponse(
    row: EnglishMcqQuestion,
  ): EnglishMcqQuestionAuthoringResponseDto {
    return {
      id: row.id,
      clerkOrgId: row.clerkOrgId,
      createdByUserId: row.createdByUserId,
      prompt: row.prompt,
      options: row.options,
      correctIndex: row.correctIndex,
      skill: row.skill,
      difficulty: row.difficulty,
      source: row.source,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private coerceTasks(value: Prisma.JsonValue): AiUsageScenarioTaskDto[] {
    if (!Array.isArray(value)) return [];
    return value
      .map((item, index) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          return null;
        }
        const candidate = item as Record<string, Prisma.JsonValue>;
        const prompt = candidate.prompt;
        if (typeof prompt !== 'string') return null;
        const id = candidate.id;
        return {
          id: typeof id === 'string' ? id : `task-${index + 1}`,
          prompt,
        };
      })
      .filter((item): item is AiUsageScenarioTaskDto => item !== null);
  }
}
