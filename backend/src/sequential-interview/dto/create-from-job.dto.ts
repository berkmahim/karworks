import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

/**
 * Body for `POST /sequential-interviews/from-job`. The candidate arrived via
 * a recruiter magic link; all pipeline config (stages, seniority, JD, track
 * hints) comes from the JobPosting, so the body carries only its id.
 */
export class CreateFromJobDto {
  @ApiProperty({
    description: 'UUID of the JobPosting whose configured pipeline to run.',
  })
  @IsUUID()
  jobId: string;
}
