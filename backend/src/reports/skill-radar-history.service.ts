import { Injectable, Logger } from '@nestjs/common';
import { InterviewCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  SkillRadarAxisDto,
  SkillRadarHistoryResponseDto,
} from './dto/skill-radar-history-response.dto';

/** Raw shape of a per-skill rating as it lives inside the Json columns. */
interface RawSkillRating {
  skill: string;
  score: number;
  summary?: string;
}

/**
 * Career-level skill-radar aggregator. Reads the per-interview
 * `skillRatings` we already persist on `InterviewEvaluation` (voice
 * categories) and inside `CodingSubmission.codeReview` (live coding),
 * groups by category, then averages each axis across all sessions.
 *
 * Kept separate from `CompositeService` (which orchestrates the
 * Gemini-generated career narrative) because this is pure deterministic
 * aggregation — no LLM call, no caching, fast enough to run on every
 * /reports/global load.
 */
@Injectable()
export class SkillRadarHistoryService {
  private readonly logger = new Logger(SkillRadarHistoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getHistory(
    candidateId: string,
  ): Promise<SkillRadarHistoryResponseDto> {
    const [evals, codingSubs] = await Promise.all([
      // Voice categories: HR, Technical, System Design.
      this.prisma.interviewEvaluation.findMany({
        where: { interview: { candidateId } },
        select: {
          skillRatings: true,
          interview: { select: { category: true } },
        },
      }),
      // Live coding: skillRatings live inside codeReview JSON. We pull
      // every isFinal submission and filter in code — the candidate's
      // submission count is small enough that a JSON-null Prisma filter
      // isn't worth the dialect noise.
      this.prisma.codingSubmission.findMany({
        where: { interview: { candidateId }, isFinal: true },
        select: { codeReview: true },
      }),
    ]);

    // `buckets[category]` is `Map<skill, {sum, count}>`. Built incrementally.
    const buckets = new Map<
      InterviewCategory,
      Map<string, { sum: number; count: number }>
    >();

    const accumulate = (
      category: InterviewCategory,
      ratings: RawSkillRating[],
    ): void => {
      let bucket = buckets.get(category);
      if (!bucket) {
        bucket = new Map();
        buckets.set(category, bucket);
      }
      for (const r of ratings) {
        if (typeof r?.skill !== 'string' || typeof r?.score !== 'number') {
          continue;
        }
        const existing = bucket.get(r.skill) ?? { sum: 0, count: 0 };
        existing.sum += r.score;
        existing.count += 1;
        bucket.set(r.skill, existing);
      }
    };

    for (const e of evals) {
      if (!Array.isArray(e.skillRatings)) continue;
      accumulate(
        e.interview.category,
        e.skillRatings as unknown as RawSkillRating[],
      );
    }

    for (const sub of codingSubs) {
      const cr = sub.codeReview as
        | { skillRatings?: RawSkillRating[] }
        | null;
      if (!cr || typeof cr !== 'object' || !Array.isArray(cr.skillRatings)) {
        continue;
      }
      accumulate(InterviewCategory.LIVE_CODING, cr.skillRatings);
    }

    return {
      hr: this.bucketToAxes(buckets.get(InterviewCategory.HR)),
      technical: this.bucketToAxes(buckets.get(InterviewCategory.TECHNICAL)),
      systemDesign: this.bucketToAxes(
        buckets.get(InterviewCategory.SYSTEM_DESIGN),
      ),
      coding: this.bucketToAxes(buckets.get(InterviewCategory.LIVE_CODING)),
    };
  }

  /** Convert one category's bucket map into the response shape. */
  private bucketToAxes(
    bucket: Map<string, { sum: number; count: number }> | undefined,
  ): SkillRadarAxisDto[] {
    if (!bucket) return [];
    return Array.from(bucket.entries()).map(([skill, v]) => ({
      skill,
      averageScore: Math.round(v.sum / v.count),
      sessionCount: v.count,
    }));
  }
}
