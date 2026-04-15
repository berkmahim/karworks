import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateInterviewDto } from './dto/create-interview.dto';
import { InterviewResponseDto } from './dto/interview-response.dto';
import { Interview, InterviewStatus } from '@prisma/client';

/**
 * InterviewsService handles all business logic for interview session lifecycle.
 *
 * Responsibilities (current phase):
 *  - Creating new interview records with PENDING status
 *
 * Future phases will extend this service with:
 *  - Status transitions (PENDING → IN_PROGRESS → COMPLETED / CANCELLED)
 *  - Transcript persistence
 *  - Scorecard linking
 */
@Injectable()
export class InterviewsService {
  private readonly logger = new Logger(InterviewsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new interview session record for the authenticated candidate.
   *
   * The `candidateId` is taken from the verified Clerk JWT — never from the
   * request body — so a candidate cannot create sessions on behalf of others.
   *
   * @param candidateId  Clerk userId from the auth guard (request.auth.sub)
   * @param dto          Optional jobId for job-linked interviews
   */
  async create(
    candidateId: string,
    dto: CreateInterviewDto,
  ): Promise<InterviewResponseDto> {
    try {
      const interview: Interview = await this.prisma.interview.create({
        data: {
          candidateId,
          jobId: dto.jobId ?? null,
          status: InterviewStatus.PENDING,
        },
      });

      this.logger.log(
        `Interview created (id=${interview.id}, candidateId=${candidateId})`,
      );

      return this.toResponseDto(interview);
    } catch (error) {
      this.logger.error(
        `Failed to create interview for candidate ${candidateId}`,
        error,
      );
      throw error;
    }
  }

  /** Maps a Prisma Interview model to the outbound InterviewResponseDto. */
  private toResponseDto(interview: Interview): InterviewResponseDto {
    const dto = new InterviewResponseDto();
    dto.id = interview.id;
    dto.candidateId = interview.candidateId;
    dto.jobId = interview.jobId;
    dto.status = interview.status;
    dto.createdAt = interview.createdAt;
    return dto;
  }
}
