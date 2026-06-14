import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  Specialization,
} from '@prisma/client';
import { CandidateInsightsService } from './candidate-insights.service';

describe('CandidateInsightsService', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
    },
    interview: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  let service: CandidateInsightsService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new CandidateInsightsService(prisma as never);
  });

  describe('getCalibration', () => {
    it('derives defaults from profile and recent scores', async () => {
      prisma.user.findUnique.mockResolvedValue({
        targetRole: 'Frontend Engineer',
        experienceLevel: 'Senior',
        techStack: ['React', 'TypeScript'],
        interviewLanguage: 'English',
        interviews: [
          { evaluation: { overallScore: 74 } },
          { evaluation: { overallScore: 78 } },
        ],
      });

      const result = await service.getCalibration('user_1');

      expect(result.defaults).toMatchObject({
        category: InterviewCategory.TECHNICAL,
        discipline: Discipline.FRONTEND,
        specialization: Specialization.REACT,
        difficulty: InterviewDifficulty.MID,
        targetRole: 'Frontend Engineer',
      });
      expect(result.categories).toHaveLength(6);
      expect(result.categories.map((category) => category.value)).toEqual(
        expect.arrayContaining([
          InterviewCategory.AI_USAGE,
          InterviewCategory.ENGLISH_PROFICIENCY,
        ]),
      );
      expect(result.rationale[0]).toContain('average 76');
    });

    it('throws when the candidate does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getCalibration('missing')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('getLearningPlan', () => {
    it('builds a 7-day plan from evaluation feedback', async () => {
      prisma.interview.findUnique.mockResolvedValue(interviewFixture());

      const result = await service.getLearningPlan('user_1', 'int_1');

      expect(result.days).toHaveLength(7);
      expect(result.priorityAreas).toContain('Architecture');
      expect(result.days[0].tasks[0].source).toBe('question-feedback');
    });

    it('rejects interviews owned by another candidate', async () => {
      prisma.interview.findUnique.mockResolvedValue({
        ...interviewFixture(),
        candidateId: 'other_user',
      });

      await expect(
        service.getLearningPlan('user_1', 'int_1'),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('getBenchmarks', () => {
    it('returns an empty unlock message before any evaluated interview', async () => {
      prisma.interview.findMany.mockResolvedValueOnce([]);

      const result = await service.getBenchmarks('user_1');

      expect(result.metrics).toEqual([]);
      expect(result.insights[0]).toContain('Complete one evaluated interview');
    });

    it('compares candidate scores against the matching cohort', async () => {
      prisma.interview.findMany
        .mockResolvedValueOnce([
          interviewFixture({
            overallScore: 80,
            cvScore: 82,
            interviewScore: 78,
          }),
        ])
        .mockResolvedValueOnce([
          interviewFixture({
            overallScore: 60,
            cvScore: 62,
            interviewScore: 58,
          }),
          interviewFixture({
            overallScore: 80,
            cvScore: 82,
            interviewScore: 78,
          }),
          interviewFixture({
            overallScore: 90,
            cvScore: 91,
            interviewScore: 89,
          }),
        ]);

      const result = await service.getBenchmarks('user_1');

      expect(result.category).toBe(InterviewCategory.TECHNICAL);
      expect(result.metrics[0]).toMatchObject({
        label: 'Overall score',
        candidateScore: 80,
        cohortAverage: 77,
        percentile: 67,
        cohortSize: 3,
      });
    });
  });

  describe('getPortfolio', () => {
    it('returns a sanitized authenticated portfolio preview', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user_1',
        targetRole: 'Frontend Engineer',
        bio: 'Builds product UI.',
        techStack: ['React'],
        projects: [
          {
            name: 'Interview OS',
            role: 'Lead',
            description: 'Built the scoring UI.',
            url: 'https://example.com',
          },
        ],
        cvAnalyses: [
          {
            overallScore: 84,
            strengths: ['React depth'],
            marketFit: 'Strong frontend fit.',
          },
        ],
        globalReport: {
          technicalIdentity: 'Product-minded frontend engineer',
          executiveSummary: 'Strong UI/product signal.',
          averageOverallScore: 79,
          averageCvScore: 84,
          averageInterviewScore: 76,
        },
      });

      const result = await service.getPortfolio('user_1');

      expect(result).toMatchObject({
        headline: 'Product-minded frontend engineer',
        publishable: false,
      });
      expect(result.projects[0].name).toBe('Interview OS');
    });
  });

  describe('getReplayInsights', () => {
    it('turns question feedback into replay moments and prompts', async () => {
      prisma.interview.findUnique.mockResolvedValue(interviewFixture());

      const result = await service.getReplayInsights('user_1', 'int_1');

      expect(result.moments[0]).toMatchObject({
        label: 'Weak answer',
        severity: 'weak',
      });
      expect(result.practicePrompts[0]).toContain('Re-answer');
      expect(result.deliveryNotes).toContain('Pacing was slightly fast.');
    });
  });

  describe('getProgress', () => {
    it('returns an empty payload before any evaluated interview', async () => {
      prisma.interview.findMany.mockResolvedValue([]);

      const result = await service.getProgress('user_1');

      expect(result.timeline).toEqual([]);
      expect(result.summary).toBeNull();
      expect(result.categories).toEqual([]);
    });

    it('builds a timeline, summary trend, and per-category breakdown', async () => {
      prisma.interview.findMany.mockResolvedValue([
        interviewFixture({ overallScore: 60 }),
        {
          ...interviewFixture({ overallScore: 80 }),
          id: 'int_2',
          createdAt: new Date('2026-05-10T00:00:00.000Z'),
        },
      ]);

      const result = await service.getProgress('user_1');

      expect(result.timeline).toHaveLength(2);
      expect(result.timeline[0].overallScore).toBe(60);
      expect(result.timeline[1].overallScore).toBe(80);
      expect(result.summary).toMatchObject({
        totalEvaluated: 2,
        firstOverall: 60,
        latestOverall: 80,
        bestOverall: 80,
        averageOverall: 70,
        trend: 20,
        trendDirection: 'up',
      });
      expect(result.categories).toEqual([
        {
          category: InterviewCategory.TECHNICAL,
          count: 2,
          averageOverall: 70,
        },
      ]);
    });
  });

  describe('getSkillGaps', () => {
    it('returns the unlock message before any evaluated interview', async () => {
      prisma.interview.findMany.mockResolvedValue([]);

      const result = await service.getSkillGaps('user_1');

      expect(result.gaps).toEqual([]);
      expect(result.strengths).toEqual([]);
      expect(result.focusInterviewId).toBeNull();
      expect(result.summary).toContain('Complete an evaluated interview');
    });

    it('buckets axes into gaps and strengths, weakest first', async () => {
      const evaluation = {
        skillRatings: [
          { skill: 'Architecture', score: 50, summary: 'Needs work.' },
          { skill: 'Communication', score: 90, summary: 'Excellent.' },
        ],
      };
      prisma.interview.findMany.mockResolvedValue([
        {
          id: 'int_1',
          category: InterviewCategory.TECHNICAL,
          createdAt: new Date('2026-05-01T00:00:00.000Z'),
          evaluation,
        },
      ]);

      const result = await service.getSkillGaps('user_1');

      expect(result.gaps).toHaveLength(1);
      expect(result.gaps[0]).toMatchObject({
        skill: 'Architecture',
        averageScore: 50,
        priority: 'focus',
      });
      expect(result.strengths).toHaveLength(1);
      expect(result.strengths[0]).toMatchObject({
        skill: 'Communication',
        priority: 'strong',
      });
      expect(result.focusInterviewId).toBe('int_1');
      expect(result.summary).toContain('Architecture');
    });

    it('averages a repeated axis across sessions and tracks its trend', async () => {
      const make = (id: string, score: number, date: string) => ({
        id,
        category: InterviewCategory.TECHNICAL,
        createdAt: new Date(date),
        evaluation: {
          skillRatings: [{ skill: 'Architecture', score, summary: 's' }],
        },
      });
      prisma.interview.findMany.mockResolvedValue([
        make('int_1', 40, '2026-05-01T00:00:00.000Z'),
        make('int_2', 60, '2026-05-10T00:00:00.000Z'),
      ]);

      const result = await service.getSkillGaps('user_1');

      expect(result.gaps[0]).toMatchObject({
        skill: 'Architecture',
        averageScore: 50,
        latestScore: 60,
        sessionCount: 2,
        trend: 20,
      });
      // focusInterviewId is the most recent evaluated interview.
      expect(result.focusInterviewId).toBe('int_2');
    });
  });

  describe('getLearningLoop', () => {
    it('returns starter drills before the first evaluated interview', async () => {
      prisma.interview.findMany.mockResolvedValue([]);

      const result = await service.getLearningLoop('user_1');

      expect(result.readiness).toBe('start');
      expect(result.drills[0]).toMatchObject({
        skill: 'Role narrative',
        linkedInterviewId: null,
      });
      expect(result.repeatInterview).toMatchObject({
        category: InterviewCategory.TECHNICAL,
        difficulty: InterviewDifficulty.MID,
        sourceInterviewId: null,
      });
    });

    it('combines progress and skill gaps into drills and a repeat recommendation', async () => {
      prisma.interview.findMany.mockResolvedValue([
        interviewFixture({ overallScore: 58 }),
        {
          ...interviewFixture({ overallScore: 72 }),
          id: 'int_2',
          createdAt: new Date('2026-05-10T00:00:00.000Z'),
          difficulty: InterviewDifficulty.MID,
          evaluation: {
            ...interviewFixture({ overallScore: 72 }).evaluation,
            skillRatings: [
              {
                skill: 'Architecture',
                score: 52,
                summary: 'Needs stronger trade-offs.',
              },
            ],
          },
        },
      ]);

      const result = await service.getLearningLoop('user_1');

      expect(result.readiness).toBe('improving');
      expect(result.summary).toContain('trend is up 14 points');
      expect(result.drills[0]).toMatchObject({
        skill: 'Architecture',
        category: InterviewCategory.TECHNICAL,
        priority: 'focus',
        linkedInterviewId: 'int_2',
      });
      expect(result.repeatInterview).toMatchObject({
        category: InterviewCategory.TECHNICAL,
        difficulty: InterviewDifficulty.MID,
        sourceInterviewId: 'int_2',
      });
      expect(result.weeklyRoadmap.at(-1)).toContain('technical interview');
    });

    it('raises the retry difficulty after a high-scoring session', async () => {
      prisma.interview.findMany.mockResolvedValue([
        {
          ...interviewFixture({ overallScore: 88 }),
          difficulty: InterviewDifficulty.MID,
          evaluation: {
            ...interviewFixture({ overallScore: 88 }).evaluation,
            skillRatings: [
              {
                skill: 'Communication',
                score: 88,
                summary: 'Strong signal.',
              },
            ],
          },
        },
      ]);

      const result = await service.getLearningLoop('user_1');

      expect(result.readiness).toBe('ready');
      expect(result.repeatInterview.difficulty).toBe(
        InterviewDifficulty.SENIOR,
      );
    });
  });
});

function interviewFixture(
  scores: {
    cvScore?: number;
    interviewScore?: number;
    overallScore?: number;
  } = {},
) {
  return {
    id: 'int_1',
    candidateId: 'user_1',
    jobId: null,
    status: InterviewStatus.COMPLETED,
    transcript: null,
    videoUrl: null,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    category: InterviewCategory.TECHNICAL,
    discipline: Discipline.FRONTEND,
    specialization: Specialization.REACT,
    difficulty: InterviewDifficulty.MID,
    targetRoleOverride: null,
    seniorityOverride: null,
    techStackOverride: [],
    languageOverride: null,
    practiceQuestion: null,
    practiceQuestionSourceInterviewId: null,
    dailyChallengeDate: null,
    conversationId: null,
    selectedProblemIds: [],
    targetJobDescription: null,
    generatedPlan: null,
    sequentialInterviewId: null,
    sequentialStage: null,
    evaluation: {
      id: 'eval_1',
      interviewId: 'int_1',
      cvScore: scores.cvScore ?? 82,
      interviewScore: scores.interviewScore ?? 74,
      overallScore: scores.overallScore ?? 78,
      pros: ['Clear React fundamentals'],
      cons: ['Needs better architecture depth'],
      cvDiscrepancies: ['Claimed architecture ownership needs stronger proof.'],
      hiddenStrengths: ['Strong debugging instincts'],
      detailedFeedback: 'Good baseline.',
      questionFeedback: [
        {
          question: 'How would you structure a large React app?',
          candidateAnswer: 'I would split components.',
          feedback: 'The answer was too implementation-heavy.',
          suggestedAnswer:
            'Explain module boundaries, data ownership, and trade-offs.',
          exampleToStandOut: 'Mention a production refactor you led.',
          strength: 'weak',
        },
      ],
      deliveryScore: 70,
      deliveryMetrics: { notes: ['Pacing was slightly fast.'] },
      skillRatings: [
        {
          skill: 'Architecture',
          score: 61,
          summary: 'Needs stronger architecture trade-offs.',
        },
      ],
      createdAt: new Date('2026-05-01T01:00:00.000Z'),
    },
  };
}
