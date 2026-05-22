import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { CreateJobDto } from './create-job.dto';

/**
 * Body for `PATCH /jobs/:id`. Every CreateJobDto field becomes optional, plus
 * a `status` toggle so a recruiter can close a posting without deleting it
 * (closing stops new candidates while keeping existing results in the pool).
 */
export class UpdateJobDto extends PartialType(CreateJobDto) {
  @ApiPropertyOptional({
    description: 'Posting lifecycle status.',
    enum: ['ACTIVE', 'CLOSED', 'DRAFT'],
    example: 'CLOSED',
  })
  @IsOptional()
  @IsString()
  @IsIn(['ACTIVE', 'CLOSED', 'DRAFT'])
  status?: string;
}
