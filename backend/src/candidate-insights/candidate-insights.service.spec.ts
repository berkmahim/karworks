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
      expect(result.categories).toHaveLength(4);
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
      expect(result.priorityAreas).toContain('System design');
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
      cons: ['Needs better system design depth'],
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
          skill: 'System design',
          score: 61,
          summary: 'Needs stronger architecture trade-offs.',
        },
      ],
      createdAt: new Date('2026-05-01T01:00:00.000Z'),
    },
  };
}
