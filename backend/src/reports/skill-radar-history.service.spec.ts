import { Test, TestingModule } from '@nestjs/testing';
import { InterviewCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SkillRadarHistoryService } from './skill-radar-history.service';

/**
 * Pure aggregation logic — every test stubs the two `findMany` calls
 * and asserts the per-category bucketing + averaging.
 */
describe('SkillRadarHistoryService', () => {
  const mockPrisma = {
    interviewEvaluation: { findMany: jest.fn() },
    codingSubmission: { findMany: jest.fn() },
  };

  let service: SkillRadarHistoryService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SkillRadarHistoryService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(SkillRadarHistoryService);
    jest.clearAllMocks();
  });

  it('returns all-empty buckets when the candidate has nothing yet', async () => {
    mockPrisma.interviewEvaluation.findMany.mockResolvedValue([]);
    mockPrisma.codingSubmission.findMany.mockResolvedValue([]);

    const result = await service.getHistory('user_abc');

    expect(result).toEqual({
      hr: [],
      technical: [],
      systemDesign: [],
      coding: [],
    });
  });

  it('averages skill scores within a category across multiple sessions', async () => {
    mockPrisma.interviewEvaluation.findMany.mockResolvedValue([
      {
        skillRatings: [
          { skill: 'Communication', score: 80, summary: '' },
          { skill: 'Ownership', score: 70, summary: '' },
        ],
        interview: { category: InterviewCategory.HR },
      },
      {
        skillRatings: [
          { skill: 'Communication', score: 90, summary: '' },
          { skill: 'Ownership', score: 60, summary: '' },
        ],
        interview: { category: InterviewCategory.HR },
      },
    ]);
    mockPrisma.codingSubmission.findMany.mockResolvedValue([]);

    const result = await service.getHistory('user_abc');

    // Two HR sessions → averages are (80+90)/2 = 85, (70+60)/2 = 65.
    expect(result.hr).toEqual(
      expect.arrayContaining([
        { skill: 'Communication', averageScore: 85, sessionCount: 2 },
        { skill: 'Ownership', averageScore: 65, sessionCount: 2 },
      ]),
    );
    expect(result.technical).toEqual([]);
  });

  it('buckets evaluations correctly by interview category', async () => {
    mockPrisma.interviewEvaluation.findMany.mockResolvedValue([
      {
        skillRatings: [{ skill: 'Communication', score: 80 }],
        interview: { category: InterviewCategory.HR },
      },
      {
        skillRatings: [{ skill: 'Technical Depth', score: 70 }],
        interview: { category: InterviewCategory.TECHNICAL },
      },
      {
        skillRatings: [{ skill: 'Data Modelling', score: 75 }],
        interview: { category: InterviewCategory.SYSTEM_DESIGN },
      },
    ]);
    mockPrisma.codingSubmission.findMany.mockResolvedValue([]);

    const result = await service.getHistory('user_abc');

    expect(result.hr).toHaveLength(1);
    expect(result.technical).toHaveLength(1);
    expect(result.systemDesign).toHaveLength(1);
    expect(result.hr[0].skill).toBe('Communication');
    expect(result.technical[0].skill).toBe('Technical Depth');
    expect(result.systemDesign[0].skill).toBe('Data Modelling');
  });

  it('pulls coding skillRatings out of the codeReview JSON blob', async () => {
    mockPrisma.interviewEvaluation.findMany.mockResolvedValue([]);
    mockPrisma.codingSubmission.findMany.mockResolvedValue([
      {
        codeReview: {
          summary: '...',
          skillRatings: [
            { skill: 'Correctness', score: 80 },
            { skill: 'Code Quality', score: 70 },
          ],
        },
      },
      {
        codeReview: {
          summary: '...',
          skillRatings: [{ skill: 'Correctness', score: 60 }],
        },
      },
    ]);

    const result = await service.getHistory('user_abc');

    expect(result.coding).toEqual(
      expect.arrayContaining([
        { skill: 'Correctness', averageScore: 70, sessionCount: 2 },
        { skill: 'Code Quality', averageScore: 70, sessionCount: 1 },
      ]),
    );
  });

  it('skips evaluations with malformed skillRatings instead of crashing', async () => {
    mockPrisma.interviewEvaluation.findMany.mockResolvedValue([
      // Legacy row (null skillRatings).
      { skillRatings: null, interview: { category: InterviewCategory.HR } },
      // Garbage shape.
      {
        skillRatings: 'not-an-array',
        interview: { category: InterviewCategory.HR },
      },
      // Mixed valid + invalid entries.
      {
        skillRatings: [
          { skill: 'Communication', score: 80 },
          { skill: 'Bad', score: 'not-a-number' },
          { score: 50 }, // missing skill
        ],
        interview: { category: InterviewCategory.HR },
      },
    ]);
    mockPrisma.codingSubmission.findMany.mockResolvedValue([]);

    const result = await service.getHistory('user_abc');

    // Only the one well-formed entry survives.
    expect(result.hr).toEqual([
      { skill: 'Communication', averageScore: 80, sessionCount: 1 },
    ]);
  });

  it('skips coding submissions whose codeReview is missing or has no ratings', async () => {
    mockPrisma.interviewEvaluation.findMany.mockResolvedValue([]);
    mockPrisma.codingSubmission.findMany.mockResolvedValue([
      { codeReview: null },
      { codeReview: { summary: 'no ratings here' } },
      {
        codeReview: {
          summary: '...',
          skillRatings: [{ skill: 'Correctness', score: 75 }],
        },
      },
    ]);

    const result = await service.getHistory('user_abc');

    expect(result.coding).toEqual([
      { skill: 'Correctness', averageScore: 75, sessionCount: 1 },
    ]);
  });
});
