import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  Prisma,
  Specialization,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CalibrationDefaultsDto,
  CalibrationOptionDto,
  CalibrationResponseDto,
} from './dto/calibration-response.dto';
import {
  LearningPlanDayDto,
  LearningPlanResponseDto,
  LearningPlanTaskDto,
} from './dto/learning-plan-response.dto';
import {
  BenchmarkMetricDto,
  BenchmarkResponseDto,
} from './dto/benchmark-response.dto';
import {
  PortfolioProjectDto,
  PortfolioResponseDto,
  PortfolioScoreDto,
} from './dto/portfolio-response.dto';
import {
  ReplayInsightsResponseDto,
  ReplayMomentDto,
} from './dto/replay-insights-response.dto';

const PROFILE_INCLUDE = {
  projects: true,
  globalReport: true,
  cvAnalyses: {
    orderBy: { createdAt: 'desc' },
    take: 1,
  },
} satisfies Prisma.UserInclude;

const INTERVIEW_WITH_EVALUATION_INCLUDE = {
  evaluation: true,
} satisfies Prisma.InterviewInclude;

type InterviewWithEvaluation = Prisma.InterviewGetPayload<{
  include: typeof INTERVIEW_WITH_EVALUATION_INCLUDE;
}>;

interface QuestionFeedbackShape {
  question: string;
  candidateAnswer: string;
  feedback: string;
  suggestedAnswer: string;
  exampleToStandOut: string;
  strength: 'strong' | 'adequate' | 'weak';
}

interface SkillRatingShape {
  skill: string;
  score: number;
  summary: string;
}

interface DeliveryMetricsShape {
  notes?: string[];
}

@Injectable()
export class CandidateInsightsService {
  constructor(private readonly prisma: PrismaService) {}

  async getCalibration(userId: string): Promise<CalibrationResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        targetRole: true,
        experienceLevel: true,
        techStack: true,
        interviewLanguage: true,
        interviews: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          include: { evaluation: true },
        },
      },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const scored = user.interviews.filter((i) => i.evaluation !== null);
    const recentAverage =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, i) => sum + i.evaluation!.overallScore, 0) /
              scored.length,
          )
        : null;

    const defaults: CalibrationDefaultsDto = {
      category: InterviewCategory.TECHNICAL,
      discipline: this.inferDiscipline(user.techStack),
      specialization: this.inferSpecialization(user.techStack),
      difficulty: this.suggestDifficulty(recentAverage, user.experienceLevel),
      targetRole: user.targetRole ?? 'Software Engineer',
      seniority: user.experienceLevel ?? 'Mid',
      techStack: user.techStack,
      language: user.interviewLanguage,
    };

    const rationale = [
      recentAverage === null
        ? 'No scored interviews yet, so calibration starts from your profile seniority.'
        : `Your last ${scored.length} scored interview(s) average ${recentAverage}, so the suggested level is ${defaults.difficulty}.`,
      defaults.discipline
        ? `Your tech stack suggests ${defaults.discipline.toLowerCase()} as the default discipline.`
        : 'No dominant discipline was detected from your tech stack yet.',
    ];

    return {
      defaults,
      categories: this.categoryOptions(),
      difficulties: this.difficultyOptions(),
      rationale,
    };
  }

  async getLearningPlan(
    userId: string,
    interviewId: string,
  ): Promise<LearningPlanResponseDto> {
    const interview = await this.getOwnedEvaluatedInterview(
      userId,
      interviewId,
    );
    const evaluation = interview.evaluation;
    if (!evaluation) {
      throw new NotFoundException('Interview evaluation not found');
    }

    const weakQuestions = this.questionFeedback(evaluation.questionFeedback)
      .filter((q) => q.strength !== 'strong')
      .slice(0, 3);
    const weakestSkills = this.skillRatings(evaluation.skillRatings)
      .sort((a, b) => a.score - b.score)
      .slice(0, 3);
    const priorityAreas = [
      ...weakestSkills.map((s) => s.skill),
      ...evaluation.cons.slice(0, 2),
    ].slice(0, 5);

    const days: LearningPlanDayDto[] = [
      this.day(1, 'Repair the weakest answer', [
        this.task(
          weakQuestions[0]?.question ?? 'Re-answer the hardest question',
          weakQuestions[0]?.suggestedAnswer ??
            'Record a tighter answer with one concrete project example.',
          'question-feedback',
        ),
      ]),
      this.day(2, 'Strengthen the lowest skill axis', [
        this.task(
          weakestSkills[0]?.skill ?? 'Core technical depth',
          weakestSkills[0]?.summary ??
            'Review the weakest competency and write three examples that prove it.',
          'skill-rating',
        ),
      ]),
      this.day(3, 'Make CV claims defensible', [
        this.task(
          'Close CV/interview gaps',
          evaluation.cvDiscrepancies[0] ??
            'Pick one resume claim and prepare a precise story that proves it.',
          'cv-discrepancy',
        ),
      ]),
      this.day(4, 'Improve delivery', [
        this.task(
          'Run a 90-second answer drill',
          this.deliveryNotes(evaluation.deliveryMetrics)[0] ??
            'Answer one technical question in under 90 seconds with a clear beginning, middle, and result.',
          'delivery',
        ),
      ]),
      this.day(5, 'Add standout evidence', [
        this.task(
          'Prepare a standout example',
          weakQuestions[0]?.exampleToStandOut ||
            evaluation.hiddenStrengths[0] ||
            'Prepare one production-quality example that differentiates you from similar candidates.',
          'standout-example',
        ),
      ]),
      this.day(6, 'Simulate pressure', [
        this.task(
          'Repeat under stricter constraints',
          'Run a timed mock answer. Stop at two minutes, then rewrite the answer in five bullets.',
          'practice-loop',
        ),
      ]),
      this.day(7, 'Retake the interview', [
        this.task(
          'Start a calibrated retry',
          `Retake a ${interview.category.toLowerCase().replace(/_/g, ' ')} interview at ${interview.difficulty ?? 'your suggested'} difficulty.`,
          'calibration',
        ),
      ]),
    ];

    return {
      interviewId,
      title: `${this.formatCategory(interview.category)} improvement sprint`,
      summary:
        'A 7-day plan generated from your scorecard, delivery metrics, and per-question coaching.',
      priorityAreas,
      days,
    };
  }

  async getBenchmarks(userId: string): Promise<BenchmarkResponseDto> {
    const own = await this.prisma.interview.findMany({
      where: {
        candidateId: userId,
        status: 'COMPLETED',
        evaluation: { isNot: null },
      },
      include: { evaluation: true },
      orderBy: { createdAt: 'desc' },
    });
    if (own.length === 0) {
      return {
        category: InterviewCategory.TECHNICAL,
        difficulty: InterviewDifficulty.MID,
        metrics: [],
        insights: [
          'Complete one evaluated interview to unlock benchmark comparisons.',
        ],
      };
    }

    const target = own[0];
    const category = target.category;
    const difficulty = target.difficulty ?? InterviewDifficulty.MID;
    const cohort = await this.prisma.interview.findMany({
      where: {
        status: 'COMPLETED',
        category,
        difficulty,
        evaluation: { isNot: null },
      },
      include: { evaluation: true },
    });

    const candidateScores = this.averageEvaluationScores(own);
    const cohortScores = this.averageEvaluationScores(cohort);
    const metrics = [
      this.benchmarkMetric('Overall score', candidateScores.overall, cohort),
      this.benchmarkMetric(
        'Interview score',
        candidateScores.interview,
        cohort,
      ),
      this.benchmarkMetric('CV score', candidateScores.cv, cohort),
    ].map((m, index) => ({
      ...m,
      cohortAverage:
        index === 0
          ? cohortScores.overall
          : index === 1
            ? cohortScores.interview
            : cohortScores.cv,
    }));

    return {
      category,
      difficulty,
      metrics,
      insights: metrics.map((m) =>
        m.percentile >= 60
          ? `Your ${m.label.toLowerCase()} is above the current ${difficulty} ${category.toLowerCase()} cohort.`
          : `Your ${m.label.toLowerCase()} is below the current cohort median; prioritize it in your next practice cycle.`,
      ),
    };
  }

  async getPortfolio(userId: string): Promise<PortfolioResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: PROFILE_INCLUDE,
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    const latestAnalysis = user.cvAnalyses[0];
    const report = user.globalReport;
    const scores: PortfolioScoreDto[] = [
      {
        label: 'Overall readiness',
        value: report?.averageOverallScore ?? latestAnalysis?.overallScore ?? 0,
      },
      {
        label: 'CV strength',
        value: report?.averageCvScore ?? latestAnalysis?.overallScore ?? 0,
      },
      {
        label: 'Interview signal',
        value: report?.averageInterviewScore ?? 0,
      },
    ];

    const projects: PortfolioProjectDto[] = user.projects.map((p) => ({
      name: p.name,
      role: p.role,
      description: p.description,
      url: p.url,
    }));

    return {
      candidateId: user.id,
      headline:
        report?.technicalIdentity ??
        user.targetRole ??
        'Software engineering candidate',
      summary:
        report?.executiveSummary ??
        latestAnalysis?.marketFit ??
        user.bio ??
        'Candidate profile preview generated from Karworks interview evidence.',
      skills: user.techStack,
      scores,
      strengths: latestAnalysis?.strengths ?? [],
      projects,
      publishable: false,
      sharingNote:
        'This is an authenticated preview. Public sharing should require explicit publish consent before exposing candidate data.',
    };
  }

  async getReplayInsights(
    userId: string,
    interviewId: string,
  ): Promise<ReplayInsightsResponseDto> {
    const interview = await this.getOwnedEvaluatedInterview(
      userId,
      interviewId,
    );
    const evaluation = interview.evaluation;
    if (!evaluation) {
      throw new NotFoundException('Interview evaluation not found');
    }

    const feedback = this.questionFeedback(evaluation.questionFeedback);
    const moments = feedback.slice(0, 6).map<ReplayMomentDto>((q) => ({
      label:
        q.strength === 'strong'
          ? 'Strong answer'
          : q.strength === 'adequate'
            ? 'Coachable answer'
            : 'Weak answer',
      question: q.question,
      observation: q.feedback,
      severity:
        q.strength === 'strong'
          ? 'strong'
          : q.strength === 'adequate'
            ? 'neutral'
            : 'weak',
      recommendation: q.suggestedAnswer,
    }));

    const strongCount = moments.filter((m) => m.severity === 'strong').length;
    const weakCount = moments.filter((m) => m.severity === 'weak').length;
    const summary =
      moments.length === 0
        ? 'No per-question moments were captured for this session.'
        : `${moments.length} answer${moments.length === 1 ? '' : 's'} reviewed — ${strongCount} strong, ${weakCount} to rework.`;

    return {
      interviewId,
      summary,
      moments,
      deliveryNotes: this.deliveryNotes(evaluation.deliveryMetrics),
      practicePrompts: feedback
        .filter((q) => q.strength !== 'strong')
        .slice(0, 3)
        .map((q) => `Re-answer: ${q.question}`),
    };
  }

  private async getOwnedEvaluatedInterview(
    userId: string,
    interviewId: string,
  ): Promise<InterviewWithEvaluation> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: INTERVIEW_WITH_EVALUATION_INCLUDE,
    });
    if (!interview) throw new NotFoundException('Interview not found');
    if (interview.candidateId !== userId) {
      throw new ForbiddenException('Interview does not belong to caller');
    }
    if (!interview.evaluation) {
      throw new NotFoundException('Interview evaluation not found');
    }
    return interview;
  }

  private inferDiscipline(techStack: string[]): Discipline | null {
    const lower = techStack.map((s) => s.toLowerCase());
    if (lower.some((s) => ['react', 'vue', 'angular', 'next'].includes(s))) {
      return Discipline.FRONTEND;
    }
    if (lower.some((s) => ['node', 'nestjs', 'spring', 'django'].includes(s))) {
      return Discipline.BACKEND;
    }
    return null;
  }

  private inferSpecialization(techStack: string[]): Specialization | null {
    const lower = techStack.map((s) => s.toLowerCase());
    if (lower.some((s) => s.includes('react'))) return Specialization.REACT;
    if (lower.some((s) => s.includes('next'))) return Specialization.NEXTJS;
    if (lower.some((s) => s.includes('typescript'))) {
      return Specialization.TYPESCRIPT;
    }
    return null;
  }

  private suggestDifficulty(
    recentAverage: number | null,
    experienceLevel: string | null,
  ): InterviewDifficulty {
    if (recentAverage !== null) {
      if (recentAverage >= 86) return InterviewDifficulty.SENIOR;
      if (recentAverage >= 68) return InterviewDifficulty.MID;
      return InterviewDifficulty.JUNIOR;
    }
    const level = (experienceLevel ?? '').toLowerCase();
    if (level.includes('staff')) return InterviewDifficulty.STAFF;
    if (level.includes('senior')) return InterviewDifficulty.SENIOR;
    if (level.includes('intern')) return InterviewDifficulty.INTERN;
    if (level.includes('junior')) return InterviewDifficulty.JUNIOR;
    return InterviewDifficulty.MID;
  }

  private categoryOptions(): CalibrationOptionDto[] {
    return [
      {
        label: 'Technical interview',
        value: InterviewCategory.TECHNICAL,
        description:
          'Role-specific fundamentals, framework depth, and trade-off questions.',
      },
      {
        label: 'Live coding',
        value: InterviewCategory.LIVE_CODING,
        description:
          'Problem solving, implementation clarity, test-case behavior, and code review.',
      },
      {
        label: 'HR / behavioral',
        value: InterviewCategory.HR,
        description:
          'Communication, ownership, conflict, collaboration, and career narrative.',
      },
      {
        label: 'System design',
        value: InterviewCategory.SYSTEM_DESIGN,
        description:
          'Architecture, scalability, reliability, constraints, and trade-off depth.',
      },
    ];
  }

  private difficultyOptions(): CalibrationOptionDto[] {
    return Object.values(InterviewDifficulty).map((value) => ({
      label: value.toLowerCase().replace(/^\w/, (char) => char.toUpperCase()),
      value,
      description: this.difficultyDescription(value),
    }));
  }

  private difficultyDescription(value: InterviewDifficulty): string {
    switch (value) {
      case InterviewDifficulty.INTERN:
        return 'Warm-up fundamentals and guided reasoning.';
      case InterviewDifficulty.JUNIOR:
        return 'Core implementation, vocabulary, and simple trade-offs.';
      case InterviewDifficulty.MID:
        return 'Production judgement, debugging, and trade-off clarity.';
      case InterviewDifficulty.SENIOR:
        return 'Architecture, ambiguity, ownership, and mentoring signals.';
      case InterviewDifficulty.STAFF:
        return 'Cross-team systems, strategic trade-offs, and leadership depth.';
    }
  }

  private questionFeedback(
    value: Prisma.JsonValue | null,
  ): QuestionFeedbackShape[] {
    if (!Array.isArray(value)) return [];
    const result: QuestionFeedbackShape[] = [];
    for (const item of value) {
      if (this.isQuestionFeedback(item)) result.push(item);
    }
    return result;
  }

  private skillRatings(value: Prisma.JsonValue | null): SkillRatingShape[] {
    if (!Array.isArray(value)) return [];
    const result: SkillRatingShape[] = [];
    for (const item of value) {
      if (this.isSkillRating(item)) result.push(item);
    }
    return result;
  }

  private deliveryNotes(value: Prisma.JsonValue | null): string[] {
    if (!this.isRecord(value)) return [];
    const metrics = value as DeliveryMetricsShape;
    return Array.isArray(metrics.notes)
      ? metrics.notes.filter((note): note is string => typeof note === 'string')
      : [];
  }

  private isQuestionFeedback(value: unknown): value is QuestionFeedbackShape {
    if (!this.isRecord(value)) return false;
    return (
      typeof value.question === 'string' &&
      typeof value.candidateAnswer === 'string' &&
      typeof value.feedback === 'string' &&
      typeof value.suggestedAnswer === 'string' &&
      typeof value.exampleToStandOut === 'string' &&
      (value.strength === 'strong' ||
        value.strength === 'adequate' ||
        value.strength === 'weak')
    );
  }

  private isSkillRating(value: unknown): value is SkillRatingShape {
    if (!this.isRecord(value)) return false;
    return (
      typeof value.skill === 'string' &&
      typeof value.score === 'number' &&
      typeof value.summary === 'string'
    );
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private day(
    day: number,
    focus: string,
    tasks: LearningPlanTaskDto[],
  ): LearningPlanDayDto {
    return { day, focus, tasks };
  }

  private task(
    title: string,
    description: string,
    source: string,
  ): LearningPlanTaskDto {
    return { title, description, source };
  }

  private formatCategory(category: InterviewCategory): string {
    return category
      .toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private averageEvaluationScores(
    interviews: Array<{
      evaluation: {
        cvScore: number;
        interviewScore: number;
        overallScore: number;
      } | null;
    }>,
  ): { cv: number; interview: number; overall: number } {
    const scored = interviews.filter((i) => i.evaluation !== null);
    if (scored.length === 0) return { cv: 0, interview: 0, overall: 0 };
    return {
      cv: Math.round(
        scored.reduce((sum, i) => sum + i.evaluation!.cvScore, 0) /
          scored.length,
      ),
      interview: Math.round(
        scored.reduce((sum, i) => sum + i.evaluation!.interviewScore, 0) /
          scored.length,
      ),
      overall: Math.round(
        scored.reduce((sum, i) => sum + i.evaluation!.overallScore, 0) /
          scored.length,
      ),
    };
  }

  private benchmarkMetric(
    label: string,
    candidateScore: number,
    cohort: Array<{
      evaluation: {
        cvScore: number;
        interviewScore: number;
        overallScore: number;
      } | null;
    }>,
  ): Omit<BenchmarkMetricDto, 'cohortAverage'> & { cohortAverage: number } {
    const scores = cohort
      .map((i) => {
        if (!i.evaluation) return null;
        if (label === 'CV score') return i.evaluation.cvScore;
        if (label === 'Interview score') return i.evaluation.interviewScore;
        return i.evaluation.overallScore;
      })
      .filter((score): score is number => score !== null);
    const belowOrEqual = scores.filter((s) => s <= candidateScore).length;
    return {
      label,
      candidateScore,
      cohortAverage:
        scores.length === 0
          ? 0
          : Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length),
      percentile:
        scores.length === 0
          ? 0
          : Math.round((belowOrEqual / scores.length) * 100),
      cohortSize: scores.length,
    };
  }
}
