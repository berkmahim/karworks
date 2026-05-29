import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CandidatePipelineStatus } from '@prisma/client';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class UpdateCandidateStatusDto {
  @ApiPropertyOptional({ enum: CandidatePipelineStatus })
  @IsEnum(CandidatePipelineStatus)
  pipelineStatus: CandidatePipelineStatus;
}

export class BulkUpdateCandidateStatusDto {
  @ApiProperty({
    description: 'SequentialInterview UUIDs to move to the target stage.',
    type: [String],
    maxItems: 200,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  sequentialInterviewIds: string[];

  @ApiProperty({ enum: CandidatePipelineStatus })
  @IsEnum(CandidatePipelineStatus)
  pipelineStatus: CandidatePipelineStatus;
}

export class BulkUpdateCandidateStatusResponseDto {
  @ApiProperty({ description: 'Number of candidate pipelines updated.' })
  updated: number;

  @ApiProperty({ enum: CandidatePipelineStatus })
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
