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
import {
  ProgressCategoryDto,
  ProgressPointDto,
  ProgressResponseDto,
  ProgressSummaryDto,
} from './dto/progress-response.dto';
import { SkillGapDto, SkillGapResponseDto } from './dto/skill-gap-response.dto';
import {
  LearningLoopDrillDto,
  LearningLoopResponseDto,
  RepeatInterviewRecommendationDto,
} from './dto/learning-loop-response.dto';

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

/** Below this average a skill axis is a "focus" gap. */
const SKILL_FOCUS_THRESHOLD = 65;
/** At or above this average a skill axis counts as a strength. */
const SKILL_STRONG_THRESHOLD = 80;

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

  /**
   * Candidate progress dashboard read model. Returns a chronological score
   * timeline, a roll-up summary (first/latest/best/average + trend), and a
   * per-category breakdown — all derived from already-persisted evaluations,
   * no LLM call.
   */
  async getProgress(userId: string): Promise<ProgressResponseDto> {
    const interviews = await this.prisma.interview.findMany({
      where: {
        candidateId: userId,
        status: 'COMPLETED',
        evaluation: { isNot: null },
      },
      include: { evaluation: true },
      orderBy: { createdAt: 'asc' },
    });

    const timeline: ProgressPointDto[] = interviews
      .filter((i) => i.evaluation !== null)
      .map((i) => ({
        interviewId: i.id,
        date: i.createdAt.toISOString(),
        category: i.category,
        difficulty: i.difficulty,
        cvScore: i.evaluation!.cvScore,
        interviewScore: i.evaluation!.interviewScore,
        overallScore: i.evaluation!.overallScore,
        deliveryScore: i.evaluation!.deliveryScore,
      }));

    if (timeline.length === 0) {
      return { timeline: [], summary: null, categories: [] };
    }

    const overalls = timeline.map((p) => p.overallScore);
    const firstOverall = overalls[0];
    const latestOverall = overalls[overalls.length - 1];
    const trend = latestOverall - firstOverall;
    const summary: ProgressSummaryDto = {
      totalEvaluated: timeline.length,
      averageOverall: Math.round(
        overalls.reduce((sum, s) => sum + s, 0) / overalls.length,
      ),
      bestOverall: Math.max(...overalls),
      latestOverall,
      firstOverall,
      trend,
      trendDirection: trend > 0 ? 'up' : trend < 0 ? 'down' : 'flat',
    };

    const byCategory = new Map<InterviewCategory, number[]>();
    for (const point of timeline) {
      const bucket = byCategory.get(point.category) ?? [];
      bucket.push(point.overallScore);
      byCategory.set(point.category, bucket);
    }
    const categories: ProgressCategoryDto[] = Array.from(
      byCategory.entries(),
    ).map(([category, scores]) => ({
      category,
      count: scores.length,
      averageOverall: Math.round(
        scores.reduce((sum, s) => sum + s, 0) / scores.length,
      ),
    }));

    return { timeline, summary, categories };
  }

  /**
   * Skill-gap tracker. Aggregates the per-axis `skillRatings` we persist on
   * every voice evaluation across all of a candidate's sessions, then buckets
   * each axis into focus / developing / strong and surfaces the weakest ones
   * first. Ties back to the per-interview learning plan via `focusInterviewId`
   * (the most recent evaluated interview) so the UI can deep-link "build a
   * plan" straight from a gap. Deterministic — no LLM call.
   */
  async getSkillGaps(userId: string): Promise<SkillGapResponseDto> {
    const interviews = await this.prisma.interview.findMany({
      where: {
        candidateId: userId,
        status: 'COMPLETED',
        evaluation: { isNot: null },
      },
      include: { evaluation: true },
      orderBy: { createdAt: 'asc' },
    });

    // Key by category::skill so the same axis name in two categories stays
    // distinct. Track sum/count for the average plus first/latest for trend.
    const acc = new Map<
      string,
      {
        skill: string;
        category: InterviewCategory;
        sum: number;
        count: number;
        firstScore: number;
        latestScore: number;
      }
    >();

    for (const interview of interviews) {
      const ratings = this.skillRatings(
        interview.evaluation?.skillRatings ?? null,
      );
      for (const rating of ratings) {
        const key = `${interview.category}::${rating.skill}`;
        const existing = acc.get(key);
        if (!existing) {
          acc.set(key, {
            skill: rating.skill,
            category: interview.category,
            sum: rating.score,
            count: 1,
            firstScore: rating.score,
            latestScore: rating.score,
          });
        } else {
          existing.sum += rating.score;
          existing.count += 1;
          // Interviews are ordered asc, so the last write is the latest.
          existing.latestScore = rating.score;
        }
      }
    }

    const focusInterviewId =
      interviews.length > 0 ? interviews[interviews.length - 1].id : null;

    const all: SkillGapDto[] = Array.from(acc.values()).map((entry) => {
      const averageScore = Math.round(entry.sum / entry.count);
      const priority: SkillGapDto['priority'] =
        averageScore < SKILL_FOCUS_THRESHOLD
          ? 'focus'
          : averageScore < SKILL_STRONG_THRESHOLD
            ? 'developing'
            : 'strong';
      return {
        skill: entry.skill,
        category: entry.category,
        averageScore,
        latestScore: entry.latestScore,
        sessionCount: entry.count,
        trend: entry.latestScore - entry.firstScore,
        priority,
        actionHint: this.skillActionHint(entry.skill, priority),
      };
    });

    const gaps = all
      .filter((s) => s.priority !== 'strong')
      .sort((a, b) => a.averageScore - b.averageScore)
      .slice(0, 8);
    const strengths = all
      .filter((s) => s.priority === 'strong')
      .sort((a, b) => b.averageScore - a.averageScore)
      .slice(0, 8);

    const summary =
      all.length === 0
        ? 'Complete an evaluated interview to start tracking skill gaps.'
        : gaps.length === 0
          ? `All ${all.length} tracked skill${all.length === 1 ? '' : 's'} are in good shape — keep reinforcing them.`
          : `${gaps.length} skill${gaps.length === 1 ? '' : 's'} need focus. Start with ${gaps[0].skill}.`;

    return { gaps, strengths, focusInterviewId, summary };
  }

  /**
   * Single next-action plan for the candidate learning loop. This stitches the
   * existing progress and skill-gap read models into drills, a one-week roadmap,
   * and a recommended repeat interview so the UI can move candidates from
   * "review report" to "practice the next loop" without another LLM call.
   */
  async getLearningLoop(userId: string): Promise<LearningLoopResponseDto> {
    const [progress, skills] = await Promise.all([
      this.getProgress(userId),
      this.getSkillGaps(userId),
    ]);

    const latestPoint =
      progress.timeline.length > 0
        ? progress.timeline[progress.timeline.length - 1]
        : null;

    if (!progress.summary || !latestPoint) {
      return {
        summary:
          'Complete one evaluated interview to unlock a personalized practice loop.',
        readiness: 'start',
        drills: this.starterDrills(),
        weeklyRoadmap: [
          'Complete one calibrated interview in your target role.',
          'Upload or update your CV so the scorecard can compare claims against answers.',
          'Review the scorecard and turn the lowest skill axis into a focused drill.',
        ],
        repeatInterview: {
          category: InterviewCategory.TECHNICAL,
          difficulty: InterviewDifficulty.MID,
          target: 'Create the first baseline scorecard.',
          reason:
            'A baseline interview is required before Karworks can detect your trend and weakest skills.',
          sourceInterviewId: null,
        },
      };
    }

    const focusItems =
      skills.gaps.length > 0
        ? skills.gaps.slice(0, 3)
        : skills.strengths.slice(0, 2);
    const drills =
      focusItems.length > 0
        ? focusItems.map((skill) =>
            this.drillForSkill(skill, skills.focusInterviewId),
          )
        : this.starterDrills();
    const primary = skills.gaps[0] ?? skills.strengths[0] ?? null;
    const readiness = this.readinessBucket(
      progress.summary.latestOverall,
      skills.gaps.length,
    );
    const repeatInterview = this.repeatRecommendation(
      latestPoint,
      primary,
      skills.focusInterviewId,
    );

    return {
      summary: this.learningLoopSummary(progress.summary, skills.gaps.length),
      readiness,
      drills,
      weeklyRoadmap: this.weeklyRoadmap(drills, repeatInterview),
      repeatInterview,
    };
  }

  private starterDrills(): LearningLoopDrillDto[] {
    return [
      {
        skill: 'Role narrative',
        category: InterviewCategory.HR,
        priority: 'developing',
        prompt:
          'Prepare a concise 60-second introduction that links your background to the target role.',
        exercise:
          'Record it once, remove filler, then repeat with one concrete project result.',
        estimatedMinutes: 15,
        linkedInterviewId: null,
      },
      {
        skill: 'Technical baseline',
        category: InterviewCategory.TECHNICAL,
        priority: 'developing',
        prompt:
          'Pick one core technology from your profile and explain a tradeoff you handled with it.',
        exercise:
          'Write three bullets: context, decision, measurable impact. Practice out loud.',
        estimatedMinutes: 20,
        linkedInterviewId: null,
      },
    ];
  }

  private drillForSkill(
    skill: SkillGapDto,
    linkedInterviewId: string | null,
  ): LearningLoopDrillDto {
    const isFocus = skill.priority === 'focus';
    return {
      skill: skill.skill,
      category: skill.category,
      priority: skill.priority,
      prompt: isFocus
        ? `Rebuild your weakest ${skill.skill} answer with a concrete example, tradeoff, and result.`
        : `Turn ${skill.skill} from developing into reliable interview evidence.`,
      exercise: isFocus
        ? 'Write a 5-bullet answer, answer it aloud in 90 seconds, then add one edge-case follow-up.'
        : 'Prepare two proof stories and one follow-up question you expect an interviewer to ask.',
      estimatedMinutes: isFocus ? 30 : 20,
      linkedInterviewId,
    };
  }

  private readinessBucket(
    latestOverall: number,
    gapCount: number,
  ): LearningLoopResponseDto['readiness'] {
    if (latestOverall >= 82 && gapCount <= 1) return 'ready';
    if (latestOverall >= 66) return 'improving';
    return 'needs_focus';
  }

  private learningLoopSummary(
    summary: ProgressSummaryDto,
    gapCount: number,
  ): string {
    const direction =
      summary.trendDirection === 'up'
        ? `up ${summary.trend} points`
        : summary.trendDirection === 'down'
          ? `down ${Math.abs(summary.trend)} points`
          : 'holding steady';
    if (gapCount === 0) {
      return `Your latest overall score is ${summary.latestOverall} and your trend is ${direction}. Keep reinforcing strengths with a calibrated retry.`;
    }
    return `Your latest overall score is ${summary.latestOverall}, trend is ${direction}, and ${gapCount} tracked skill${gapCount === 1 ? '' : 's'} need focused practice.`;
  }

  private repeatRecommendation(
    latestPoint: ProgressPointDto,
    primary: SkillGapDto | null,
    focusInterviewId: string | null,
  ): RepeatInterviewRecommendationDto {
    const category = primary?.category ?? latestPoint.category;
    const difficulty =
      latestPoint.overallScore >= 86
        ? this.raiseDifficulty(latestPoint.difficulty)
        : (latestPoint.difficulty ?? InterviewDifficulty.MID);
    return {
      category,
      difficulty,
      target: primary
        ? `Retest ${primary.skill} with stricter follow-ups.`
        : 'Validate that your strongest answers stay consistent under pressure.',
      reason: primary
        ? `${primary.skill} is the clearest signal to improve before the next attempt.`
        : 'No major gap is currently detected, so the next loop should verify consistency.',
      sourceInterviewId: focusInterviewId ?? latestPoint.interviewId,
    };
  }

  private raiseDifficulty(
    current: InterviewDifficulty | null,
  ): InterviewDifficulty {
    switch (current) {
      case InterviewDifficulty.INTERN:
      case InterviewDifficulty.JUNIOR:
        return InterviewDifficulty.MID;
      case InterviewDifficulty.MID:
        return InterviewDifficulty.SENIOR;
      case InterviewDifficulty.SENIOR:
      case InterviewDifficulty.STAFF:
        return InterviewDifficulty.STAFF;
      default:
        return InterviewDifficulty.MID;
    }
  }

  private weeklyRoadmap(
    drills: LearningLoopDrillDto[],
    repeat: RepeatInterviewRecommendationDto,
  ): string[] {
    const first = drills[0];
    const second = drills[1];
    return [
      first
        ? `Day 1: Complete the ${first.skill} drill and save the strongest 90-second answer.`
        : 'Day 1: Review your latest scorecard and pick one answer to rewrite.',
      second
        ? `Day 2: Practice ${second.skill} with two proof stories and one follow-up.`
        : 'Day 2: Prepare a second proof story for your target role.',
      'Day 3: Update your CV/profile evidence for the claims that came up in the scorecard.',
      'Day 4: Run a timed mock answer set: intro, technical depth, and one behavioural story.',
      `Day 5: Repeat a ${repeat.category.toLowerCase().replace(/_/g, ' ')} interview at ${repeat.difficulty.toLowerCase()} level.`,
    ];
  }

  private skillActionHint(
    skill: string,
    priority: SkillGapDto['priority'],
  ): string {
    switch (priority) {
      case 'focus':
        return `Prioritize ${skill}: drill it this week and prepare two concrete examples that prove it.`;
      case 'developing':
        return `Keep building ${skill} — you are close. Target it in your next practice interview.`;
      case 'strong':
        return `${skill} is a strength. Use it as an anchor story in interviews.`;
    }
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
        label: 'AI usage',
        value: InterviewCategory.AI_USAGE,
        description:
          'Prompt framing, context quality, iteration, validation, and AI-assisted workflow judgment.',
      },
      {
        label: 'English proficiency',
        value: InterviewCategory.ENGLISH_PROFICIENCY,
        description:
          'Spoken clarity, fluency, grammar, vocabulary, comprehension, and written accuracy.',
      },
      {
        label: 'Architecture',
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
    if (category === InterviewCategory.AI_USAGE) return 'AI Usage';
    if (category === InterviewCategory.ENGLISH_PROFICIENCY) {
      return 'English Proficiency';
    }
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
