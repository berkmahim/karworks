import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CodingProblemDto } from './dto/coding-problem.dto';

/**
 * ProblemBankService is the read-side of the curated problem catalog.
 *
 * In v1 it serves one job: fetch a single problem and return it shaped
 * for the candidate UI (description + visible test cases + hidden count,
 * never hidden inputs).
 *
 * Listing / filtering APIs aren't exposed yet — the plan generator picks
 * problems server-side, the candidate doesn't browse the catalog. We'll
 * add a recruiter-only browse endpoint when that surface comes online.
 */
@Injectable()
export class ProblemBankService {
  private readonly logger = new Logger(ProblemBankService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fetch a single problem for a candidate currently in an interview.
   *
   * Authorisation:
   *   - The interview must belong to the candidate.
   *   - The problem must be one of the interview's `selectedProblemIds`.
   *     This prevents a candidate from probing the entire bank by
   *     guessing problem IDs.
   *
   * Hidden-input safety: we shape the DTO ourselves (don't `findUnique`
   * + spread) so a future schema change can't accidentally leak hidden
   * inputs to the client.
   */
  async getProblemForCandidate(
    interviewId: string,
    problemId: string,
    candidateId: string,
  ): Promise<CodingProblemDto> {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
    });
    if (!interview) {
      throw new NotFoundException(`Interview ${interviewId} not found`);
    }
    if (interview.candidateId !== candidateId) {
      throw new ForbiddenException(
        'You can only fetch problems for your own interviews',
      );
    }
    if (
      interview.selectedProblemIds.length > 0 &&
      !interview.selectedProblemIds.includes(problemId)
    ) {
      throw new ForbiddenException(
        'This problem is not part of your current interview',
      );
    }

    const problem = await this.prisma.codingProblem.findUnique({
      where: { id: problemId },
      include: { testCases: { orderBy: { ordinal: 'asc' } } },
    });
    if (!problem) {
      throw new NotFoundException(`Problem ${problemId} not found`);
    }

    const visibleCases = problem.testCases.filter((t) => !t.isHidden);
    const hiddenCount = problem.testCases.length - visibleCases.length;

    return {
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty,
      topics: problem.topics,
      description: problem.description,
      constraints: problem.constraints,
      // Examples + starter code are stored as Json — Prisma types them as
      // JsonValue. We trust the seed/admin pipeline to keep these in
      // shape; defensive shaping here would just paper over real bugs.
      // Cast through unknown — Prisma's Json column is typed as
      // JsonValue (no nominal overlap with our DTO array shape). The
      // seed pipeline guarantees the structural shape.
      examples: problem.examples as unknown as CodingProblemDto['examples'],
      starterCode:
        (problem.starterCode as Record<string, string> | null) ?? {},
      visibleTestCases: visibleCases.map((t) => ({
        id: t.id,
        ordinal: t.ordinal,
        input: t.input as unknown[],
        expected: t.expected,
      })),
      hiddenTestCount: hiddenCount,
    };
  }
}
