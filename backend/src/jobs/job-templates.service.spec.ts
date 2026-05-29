import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { mockDeep, mockReset } from 'jest-mock-extended';
import {
  InterviewCategory,
  InterviewDifficulty,
  JobTemplate,
  Prisma,
} from '@prisma/client';
import { JobTemplatesService } from './job-templates.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const ORG_ID = 'org_abc';
const OTHER_ORG = 'org_other';
const USER_ID = 'user_recruiter';
const TEMPLATE_ID = '22222222-2222-2222-2222-222222222222';
const FIXED_DATE = new Date('2026-05-29T12:00:00.000Z');

function makeTemplate(overrides: Partial<JobTemplate> = {}): JobTemplate {
  return {
    id: TEMPLATE_ID,
    clerkOrgId: ORG_ID,
    createdByUserId: USER_ID,
    name: 'Senior Frontend (EU)',
    title: 'Senior Frontend Engineer',
    description: 'Build delightful UIs.',
    seniority: InterviewDifficulty.SENIOR,
    stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
    discipline: null,
    specialization: null,
    codingLanguage: 'typescript',
    language: 'English',
    scorecardTemplate: null,
    createdAt: FIXED_DATE,
    updatedAt: FIXED_DATE,
    ...overrides,
  };
}

describe('JobTemplatesService', () => {
  let service: JobTemplatesService;
  const mockPrisma = mockDeep<PrismaService>();
  const mockAudit = { record: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JobTemplatesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditService, useValue: mockAudit },
      ],
    }).compile();

    service = module.get<JobTemplatesService>(JobTemplatesService);
    jest.clearAllMocks();
    mockReset(mockPrisma);
  });

  describe('create', () => {
    it('persists a template scoped to the org and audits the write', async () => {
      mockPrisma.jobTemplate.create.mockResolvedValue(makeTemplate());

      const result = await service.create(ORG_ID, USER_ID, {
        name: '  Senior Frontend (EU)  ',
        title: '  Senior Frontend Engineer  ',
        seniority: InterviewDifficulty.SENIOR,
        stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
      });

      expect(result.id).toBe(TEMPLATE_ID);
      expect(mockPrisma.jobTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          clerkOrgId: ORG_ID,
          createdByUserId: USER_ID,
          name: 'Senior Frontend (EU)',
          title: 'Senior Frontend Engineer',
          stages: [InterviewCategory.HR, InterviewCategory.TECHNICAL],
          scorecardTemplate: Prisma.JsonNull,
        }),
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'job.template.create',
          targetType: 'JobTemplate',
          targetId: TEMPLATE_ID,
        }),
      );
    });

    it('defaults omitted fields and stores an empty stages array', async () => {
      mockPrisma.jobTemplate.create.mockResolvedValue(
        makeTemplate({ stages: [], scorecardTemplate: null }),
      );

      await service.create(ORG_ID, USER_ID, { name: 'Bare template' });

      expect(mockPrisma.jobTemplate.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          stages: [],
          title: null,
          seniority: null,
        }),
      });
    });

    it('stores a provided scorecard template as JSON', async () => {
      mockPrisma.jobTemplate.create.mockResolvedValue(makeTemplate());

      await service.create(ORG_ID, USER_ID, {
        name: 'With rubric',
        scorecardTemplate: {
          name: 'Rubric',
          criteria: [{ name: 'A', description: 'x', weight: 100 }],
        },
      });

      const arg = mockPrisma.jobTemplate.create.mock.calls[0][0].data;
      expect(arg.scorecardTemplate).not.toBe(Prisma.JsonNull);
    });
  });

  describe('findAllForOrg', () => {
    it('lists org templates most-recently-updated first', async () => {
      mockPrisma.jobTemplate.findMany.mockResolvedValue([makeTemplate()]);

      const result = await service.findAllForOrg(ORG_ID);

      expect(result).toHaveLength(1);
      expect(mockPrisma.jobTemplate.findMany).toHaveBeenCalledWith({
        where: { clerkOrgId: ORG_ID },
        orderBy: { updatedAt: 'desc' },
      });
    });
  });

  describe('findOneForOrg', () => {
    it('returns the template when it belongs to the org', async () => {
      mockPrisma.jobTemplate.findFirst.mockResolvedValue(makeTemplate());

      const result = await service.findOneForOrg(TEMPLATE_ID, ORG_ID);

      expect(result.id).toBe(TEMPLATE_ID);
      expect(mockPrisma.jobTemplate.findFirst).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID, clerkOrgId: ORG_ID },
      });
    });

    it('throws NotFoundException for a foreign-org template', async () => {
      mockPrisma.jobTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.findOneForOrg(TEMPLATE_ID, OTHER_ORG),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates only provided fields and clears the rubric with null', async () => {
      mockPrisma.jobTemplate.findFirst.mockResolvedValue(makeTemplate());
      mockPrisma.jobTemplate.update.mockResolvedValue(
        makeTemplate({ name: 'Renamed' }),
      );

      await service.update(TEMPLATE_ID, ORG_ID, USER_ID, {
        name: 'Renamed',
        scorecardTemplate: null,
      });

      expect(mockPrisma.jobTemplate.update).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID },
        data: { name: 'Renamed', scorecardTemplate: Prisma.JsonNull },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'job.template.update' }),
      );
    });

    it('rejects updates for a template outside the org', async () => {
      mockPrisma.jobTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.update(TEMPLATE_ID, OTHER_ORG, USER_ID, { name: 'x' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.jobTemplate.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an owned template and audits it', async () => {
      mockPrisma.jobTemplate.findFirst.mockResolvedValue(makeTemplate());
      mockPrisma.jobTemplate.delete.mockResolvedValue(makeTemplate());

      await service.remove(TEMPLATE_ID, ORG_ID, USER_ID);

      expect(mockPrisma.jobTemplate.delete).toHaveBeenCalledWith({
        where: { id: TEMPLATE_ID },
      });
      expect(mockAudit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'job.template.delete' }),
      );
    });

    it('rejects deletes for a foreign-org template', async () => {
      mockPrisma.jobTemplate.findFirst.mockResolvedValue(null);

      await expect(
        service.remove(TEMPLATE_ID, OTHER_ORG, USER_ID),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrisma.jobTemplate.delete).not.toHaveBeenCalled();
    });
  });
});
