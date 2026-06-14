import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mockDeep, mockReset } from 'jest-mock-extended';
import {
  AiUsageScenario,
  AiUsageScenarioKind,
  EnglishMcqQuestion,
  InterviewContentSource,
  InterviewDifficulty,
} from '@prisma/client';
import { AssessmentContentService } from './assessment-content.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const ORG_ID = 'org_abc';
const OTHER_ORG = 'org_other';
const USER_ID = 'user_recruiter';
const AI_SCENARIO_ID = '11111111-1111-4111-8111-111111111111';
const ENGLISH_QUESTION_ID = '22222222-2222-4222-8222-222222222222';
const FIXED_DATE = new Date('2026-06-14T10:00:00.000Z');

function makeAiScenario(
  overrides: Partial<AiUsageScenario> = {},
): AiUsageScenario {
  return {
    id: AI_SCENARIO_ID,
    clerkOrgId: ORG_ID,
    createdByUserId: USER_ID,
    source: InterviewContentSource.AUTHORED,
    title: 'Refactor a brittle interview room',
    brief: 'Guide an AI assistant through a scoped production refactor.',
    kind: AiUsageScenarioKind.PROMPT_AUTHORING,
    difficulty: InterviewDifficulty.SENIOR,
    tasks: [
      { id: 'context', prompt: 'Write the initial context prompt.' },
      { id: 'review', prompt: 'Write the self-review prompt.' },
    ],
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

function makeEnglishQuestion(
  overrides: Partial<EnglishMcqQuestion> = {},
): EnglishMcqQuestion {
  return {
    id: ENGLISH_QUESTION_ID,
    clerkOrgId: ORG_ID,
    createdByUserId: USER_ID,
    source: InterviewContentSource.AUTHORED,
    prompt: 'Choose the clearest technical explanation.',
    options: [
      'Cache good.',
      'Caching improves read latency with invalidation.',
    ],
    correctIndex: 1,
    skill: 'Technical vocabulary',
    difficulty: InterviewDifficulty.MID,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

describe('AssessmentContentService', () => {
  let service: AssessmentContentService;
  const mockPrisma = mockDeep<PrismaService>();
  const mockAudit = { record: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssessmentContentService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get(AssessmentContentService);
    jest.clearAllMocks();
    mockReset(mockPrisma);
  });

  describe('AI usage scenarios', () => {
    it('creates an authored org scenario and audits it', async () => {
      mockPrisma.aiUsageScenario.create.mockResolvedValue(makeAiScenario());

      const result = await service.createAiUsageScenario(ORG_ID, USER_ID, {
        title: ' Refactor a brittle interview room ',
        brief: ' Guide an AI assistant through a scoped production refactor. ',
        kind: AiUsageScenarioKind.PROMPT_AUTHORING,
        difficulty: InterviewDifficulty.SENIOR,
        tasks: [
          { id: ' context ', prompt: ' Write the initial context prompt. ' },
        ],
      });

      expect(result.id).toBe(AI_SCENARIO_ID);
      expect(mockPrisma.aiUsageScenario.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_ID,
          createdByUserId: USER_ID,
          source: InterviewContentSource.AUTHORED,
          title: 'Refactor a brittle interview room',
          brief: 'Guide an AI assistant through a scoped production refactor.',
          tasks: [
            { id: 'context', prompt: 'Write the initial context prompt.' },
          ],
        }),
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'assessment.ai_usage.create' }),
      );
    });

    it('lists only authored scenarios for the current org', async () => {
      mockPrisma.aiUsageScenario.findMany.mockResolvedValue([makeAiScenario()]);

      const result = await service.listAiUsageScenarios(ORG_ID);

      expect(result).toHaveLength(1);
      expect(mockPrisma.aiUsageScenario.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_ID, source: InterviewContentSource.AUTHORED },
        orderBy: { updatedAt: 'desc' },
      });
    });

    it('updates an owned authored scenario', async () => {
      mockPrisma.aiUsageScenario.findFirst.mockResolvedValue(makeAiScenario());
      mockPrisma.aiUsageScenario.update.mockResolvedValue(
        makeAiScenario({ title: 'New title' }),
      );

      await service.updateAiUsageScenario(AI_SCENARIO_ID, ORG_ID, USER_ID, {
        title: ' New title ',
      });

      expect(mockPrisma.aiUsageScenario.update).toHaveBeenCalledWith({
        where: { id: AI_SCENARIO_ID },
        data: { title: 'New title' },
      });
    });

    it('returns 404 for a foreign org or curated scenario', async () => {
      mockPrisma.aiUsageScenario.findFirst.mockResolvedValue(null);

      await expect(
        service.updateAiUsageScenario(AI_SCENARIO_ID, OTHER_ORG, USER_ID, {
          title: 'New title',
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.aiUsageScenario.update).not.toHaveBeenCalled();
    });

    it('deletes an owned scenario and audits it', async () => {
      mockPrisma.aiUsageScenario.findFirst.mockResolvedValue(makeAiScenario());
      mockPrisma.aiUsageScenario.delete.mockResolvedValue(makeAiScenario());

      await service.removeAiUsageScenario(AI_SCENARIO_ID, ORG_ID, USER_ID);

      expect(mockPrisma.aiUsageScenario.delete).toHaveBeenCalledWith({
        where: { id: AI_SCENARIO_ID },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'assessment.ai_usage.delete' }),
      );
    });
  });

  describe('English MCQ questions', () => {
    it('creates an authored org question and audits it', async () => {
      mockPrisma.englishMcqQuestion.create.mockResolvedValue(
        makeEnglishQuestion(),
      );

      const result = await service.createEnglishMcqQuestion(ORG_ID, USER_ID, {
        prompt: ' Choose the clearest technical explanation. ',
        options: [
          ' Cache good. ',
          ' Caching improves read latency with invalidation. ',
        ],
        correctIndex: 1,
        skill: ' Technical vocabulary ',
        difficulty: InterviewDifficulty.MID,
      });

      expect(result.id).toBe(ENGLISH_QUESTION_ID);
      expect(mockPrisma.englishMcqQuestion.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_ID,
          source: InterviewContentSource.AUTHORED,
          options: [
            'Cache good.',
            'Caching improves read latency with invalidation.',
          ],
          skill: 'Technical vocabulary',
        }),
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'assessment.english_mcq.create' }),
      );
    });

    it('rejects a correctIndex outside the options list', async () => {
      await expect(
        service.createEnglishMcqQuestion(ORG_ID, USER_ID, {
          prompt: 'Choose the clearest technical explanation.',
          options: ['A', 'B'],
          correctIndex: 3,
          difficulty: InterviewDifficulty.MID,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.englishMcqQuestion.create).not.toHaveBeenCalled();
    });

    it('lists authored questions for the current org', async () => {
      mockPrisma.englishMcqQuestion.findMany.mockResolvedValue([
        makeEnglishQuestion(),
      ]);

      const result = await service.listEnglishMcqQuestions(ORG_ID);

      expect(result).toHaveLength(1);
      expect(mockPrisma.englishMcqQuestion.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_ID, source: InterviewContentSource.AUTHORED },
        orderBy: { updatedAt: 'desc' },
      });
    });

    it('updates an owned question and validates the resulting answer index', async () => {
      mockPrisma.englishMcqQuestion.findFirst.mockResolvedValue(
        makeEnglishQuestion(),
      );
      mockPrisma.englishMcqQuestion.update.mockResolvedValue(
        makeEnglishQuestion({ options: ['A', 'B', 'C'], correctIndex: 2 }),
      );

      await service.updateEnglishMcqQuestion(
        ENGLISH_QUESTION_ID,
        ORG_ID,
        USER_ID,
        {
          options: [' A ', ' B ', ' C '],
          correctIndex: 2,
        },
      );

      expect(mockPrisma.englishMcqQuestion.update).toHaveBeenCalledWith({
        where: { id: ENGLISH_QUESTION_ID },
        data: { options: ['A', 'B', 'C'], correctIndex: 2 },
      });
    });

    it('returns 404 for a foreign org or curated question', async () => {
      mockPrisma.englishMcqQuestion.findFirst.mockResolvedValue(null);

      await expect(
        service.removeEnglishMcqQuestion(
          ENGLISH_QUESTION_ID,
          OTHER_ORG,
          USER_ID,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.englishMcqQuestion.delete).not.toHaveBeenCalled();
    });
  });
});
