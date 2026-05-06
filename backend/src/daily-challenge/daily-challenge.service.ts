import { Injectable, Logger } from '@nestjs/common';
import { InterviewStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InterviewsService } from '../interviews/interviews.service';
import { InterviewResponseDto } from '../interviews/dto/interview-response.dto';
import {
  DailyChallengeQuestion,
  getQuestionForDate,
  todayUtcMidnight,
} from './daily-challenge.questions';
import { DailyChallengeStatusDto } from './dto/daily-challenge-status.dto';

/**
 * The Daily Challenge feature surfaces one curated question per UTC day to
 * every candidate, drives habit-forming engagement, and creates a shared
 * "everyone-took-the-same-question-today" hook for future leaderboards.
 *
 * The service is intentionally thin: it doesn't compose the question text
 * (that lives in `daily-challenge.questions.ts`) and it delegates the
 * actual interview creation to `InterviewsService` so all the existing
 * dynamic-variable plumbing applies.
 */
@Injectable()
export class DailyChallengeService {
  private readonly logger = new Logger(DailyChallengeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly interviews: InterviewsService,
  ) {}

  /**
   * Today's challenge plus the candidate's status for it.
   *
   * Status fields:
   *  - `attempted` — whether the candidate has any interview row tagged for
   *    today (regardless of completion state).
   *  - `completed` — whether the tagged interview also has an evaluation.
   *  - `attemptInterviewId` — the existing attempt's id (so the dashboard
   *    can deep-link straight back into it).
   */
  async getTodayStatus(candidateId: string): Promise<DailyChallengeStatusDto> {
    const today = todayUtcMidnight();
    const challenge = getQuestionForDate(today);

    const existing = await this.prisma.interview.findFirst({
      where: {
        candidateId,
        dailyChallengeDate: today,
      },
      include: { evaluation: true },
      orderBy: { createdAt: 'desc' },
    });

    return {
      date: today.toISOString().slice(0, 10),
      question: challenge.question,
      topic: challenge.topic,
      category: challenge.category,
      discipline: challenge.discipline ?? null,
      specialization: challenge.specialization ?? null,
      difficulty: challenge.difficulty,
      attempted: existing !== null,
      completed:
        existing !== null &&
        (existing.status === InterviewStatus.COMPLETED ||
          existing.evaluation !== null),
      attemptInterviewId: existing?.id ?? null,
    };
  }

  /**
   * Idempotently start (or resume) today's daily challenge attempt.
   *
   * If the candidate already has a row for today, we return its id so the
   * dashboard widget routes back into the same session — never multiple
   * concurrent rows for one challenge. Otherwise we create a fresh
   * `practiceQuestion`-mode interview tagged with today's date.
   */
  async startTodayAttempt(
    candidateId: string,
  ): Promise<InterviewResponseDto> {
    const today = todayUtcMidnight();
    const challenge: DailyChallengeQuestion = getQuestionForDate(today);

    const existing = await this.prisma.interview.findFirst({
      where: { candidateId, dailyChallengeDate: today },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) {
      this.logger.log(
        `Daily challenge resumed for ${candidateId} (existing id=${existing.id})`,
      );
      // Reuse the InterviewsService mapper so the response shape exactly
      // matches what the rest of the app sees from /interviews endpoints.
      return this.interviews.toResponseDto(existing);
    }

    const created = await this.prisma.interview.create({
      data: {
        candidateId,
        status: InterviewStatus.PENDING,
        category: challenge.category,
        discipline: challenge.discipline,
        specialization: challenge.specialization,
        difficulty: challenge.difficulty,
        practiceQuestion: challenge.question,
        dailyChallengeDate: today,
      },
    });

    this.logger.log(
      `Daily challenge started for ${candidateId} (date=${today.toISOString().slice(0, 10)}, id=${created.id})`,
    );
    return this.interviews.toResponseDto(created);
  }
}
