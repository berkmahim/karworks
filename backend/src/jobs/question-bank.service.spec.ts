import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { mockDeep, mockReset } from 'jest-mock-extended';
import {
  InterviewCategory,
  InterviewDifficulty,
  QuestionBankItem,
} from '@prisma/client';
import { QuestionBankService } from './question-bank.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const ORG_ID = 'org_abc';
const OTHER_ORG = 'org_other';
const USER_ID = 'user_recruiter';
const ITEM_ID = '33333333-3333-3333-3333-333333333333';
const FIXED_DATE = new Date('2026-05-29T12:00:00.000Z');

function makeItem(overrides: Partial<QuestionBankItem> = {}): QuestionBankItem {
  return {
    id: ITEM_ID,
    clerkOrgId: ORG_ID,
    createdByUserId: USER_ID,
    prompt: 'Design a rate limiter.',
    category: InterviewCategory.TECHNICAL,
    difficulty: InterviewDifficulty.SENIOR,
    tags: ['system-design'],
    notes: 'Look for token-bucket reasoning.',
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

describe('QuestionBankService', () => {
  let service: QuestionBankService;
  const mockPrisma = mockDeep<PrismaService>();
  const mockAudit = { record: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuestionBankService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<QuestionBankService>(QuestionBankService);
    jest.clearAllMocks();
    mockReset(mockPrisma);
  });

  describe('create', () => {
    it('persists a trimmed, deduped question and audits it', async () => {
      mockPrisma.questionBankItem.create.mockResolvedValue(makeItem());

      const result = await service.create(ORG_ID, USER_ID, {
        prompt: '  Design a rate limiter.  ',
        category: InterviewCategory.TECHNICAL,
        difficulty: InterviewDifficulty.SENIOR,
        tags: ['system-design', ' system-design ', '', 'backend'],
        notes: '  Look for token-bucket reasoning.  ',
      });

      expect(result.id).toBe(ITEM_ID);
      expect(mockPrisma.questionBankItem.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_ID,
          createdByUserId: USER_ID,
          prompt: 'Design a rate limiter.',
          category: InterviewCategory.TECHNICAL,
          tags: ['system-design', 'backend'],
          notes: 'Look for token-bucket reasoning.',
        }),
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'question.bank.create',
          targetType: 'QuestionBankItem',
        }),
      );
    });

    it('defaults missing tags to an empty array and notes to null', async () => {
      mockPrisma.questionBankItem.create.mockResolvedValue(
        makeItem({ tags: [], notes: null }),
      );

      await service.create(ORG_ID, USER_ID, {
        prompt: 'Tell me about yourself.',
        category: InterviewCategory.HR,
      });

      expect(mockPrisma.questionBankItem.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tags: [], notes: null }),
      });
    });
  });

  describe('findAllForOrg', () => {
    it('lists org questions newest-first with no filter', async () => {
      mockPrisma.questionBankItem.findMany.mockResolvedValue([makeItem()]);

      const result = await service.findAllForOrg(ORG_ID);

      expect(result).toHaveLength(1);
      expect(mockPrisma.questionBankItem.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_ID },
        orderBy: { updatedAt: 'desc' },
      });
    });

    it('applies category + case-insensitive search filters', async () => {
      mockPrisma.questionBankItem.findMany.mockResolvedValue([]);

      await service.findAllForOrg(ORG_ID, {
        category: InterviewCategory.HR,
        search: 'culture',
      });

      expect(mockPrisma.questionBankItem.findMany).toHaveBeenCalledWith({
        where: {
          clerkOrgId: ORG_ID,
          category: InterviewCategory.HR,
          prompt: { contains: 'culture', mode: 'insensitive' },
        },
        orderBy: { updatedAt: 'desc' },
      });
    });
  });

  describe('update', () => {
    it('updates provided fields and clears notes with null', async () => {
      mockPrisma.questionBankItem.findFirst.mockResolvedValue(makeItem());
      mockPrisma.questionBankItem.update.mockResolvedValue(
        makeItem({ notes: null }),
      );

      await service.update(ITEM_ID, ORG_ID, USER_ID, {
        prompt: 'New prompt',
        notes: null,
      });

      expect(mockPrisma.questionBankItem.update).toHaveBeenCalledWith({
        where: { id: ITEM_ID },
        data: { prompt: 'New prompt', notes: null },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'question.bank.update' }),
      );
    });

    it('rejects updates for a foreign-org question', async () => {
      mockPrisma.questionBankItem.findFirst.mockResolvedValue(null);

      await expect(
        service.update(ITEM_ID, OTHER_ORG, USER_ID, { prompt: 'x' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.questionBankItem.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an owned question and audits it', async () => {
      mockPrisma.questionBankItem.findFirst.mockResolvedValue(makeItem());
      mockPrisma.questionBankItem.delete.mockResolvedValue(makeItem());

      await service.remove(ITEM_ID, ORG_ID, USER_ID);

      expect(mockPrisma.questionBankItem.delete).toHaveBeenCalledWith({
        where: { id: ITEM_ID },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'question.bank.delete' }),
      );
    });

    it('rejects deletes for a foreign-org question', async () => {
      mockPrisma.questionBankItem.findFirst.mockResolvedValue(null);

      await expect(service.remove(ITEM_ID, OTHER_ORG, USER_ID)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrisma.questionBankItem.delete).not.toHaveBeenCalled();
    });
  });
});
