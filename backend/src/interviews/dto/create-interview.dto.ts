import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * DTO for creating a new interview session.
 *
 * `jobId` is optional — candidates can start a generic practice interview
 * without it being linked to a specific job posting.
 * `candidateId` is NOT part of this DTO; it is injected server-side from the
 * authenticated Clerk session to prevent spoofing.
 */
export class CreateInterviewDto {
  @ApiPropertyOptional({
    description: 'UUID of the JobPosting to interview for. Omit for a generic practice session.',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  jobId?: string;
}
