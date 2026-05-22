import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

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
}
