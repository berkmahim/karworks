import { ApiPropertyOptional } from '@nestjs/swagger';
import { CandidatePipelineStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

/**
 * Query string for the recruiter leaderboard. `jobId` is optional: when
 * omitted the endpoint returns every tagged candidate flow in the active org.
 */
export class RecruiterCandidatesQueryDto {
  @ApiPropertyOptional({
    description: 'Filter leaderboard rows to one JobPosting UUID.',
  })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional({
    enum: CandidatePipelineStatus,
    description: 'Filter by recruiter-owned ATS pipeline status.',
  })
  @IsOptional()
  @IsEnum(CandidatePipelineStatus)
  status?: CandidatePipelineStatus;
}
