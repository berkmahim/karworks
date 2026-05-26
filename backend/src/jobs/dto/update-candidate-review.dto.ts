import { ApiPropertyOptional } from '@nestjs/swagger';
import { CandidatePipelineStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateCandidateStatusDto {
  @ApiPropertyOptional({ enum: CandidatePipelineStatus })
  @IsEnum(CandidatePipelineStatus)
  pipelineStatus: CandidatePipelineStatus;
}

export class UpdateCandidateNoteDto {
  @ApiPropertyOptional({
    description: 'Private recruiter note for this candidate pipeline.',
    nullable: true,
    maxLength: 4000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  note?: string | null;
}
