import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  CandidatePipelineStatus,
  SequentialInterviewStatus,
} from '@prisma/client';

export class RecruiterCandidateStageDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: InterviewStatus })
  status: InterviewStatus;

  @ApiPropertyOptional({ nullable: true, example: 82 })
  score: number | null;

  @ApiPropertyOptional({ nullable: true })
  interviewId: string | null;
}

export class RecruiterCandidateRowDto {
  @ApiProperty()
  sequentialInterviewId: string;

  @ApiProperty()
  candidateId: string;

  @ApiProperty()
  candidateLabel: string;

  @ApiProperty()
  candidateEmail: string;

  @ApiPropertyOptional({ nullable: true })
  targetRole: string | null;

  @ApiPropertyOptional({ nullable: true })
  jobId: string | null;

  @ApiPropertyOptional({ nullable: true })
  jobTitle: string | null;

  @ApiProperty({ enum: SequentialInterviewStatus })
  status: SequentialInterviewStatus;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiPropertyOptional({ nullable: true, example: 79 })
  overallScore: number | null;

  @ApiProperty({ enum: CandidatePipelineStatus })
  pipelineStatus: CandidatePipelineStatus;

  @ApiPropertyOptional({ nullable: true })
  note: string | null;

  @ApiProperty({ type: [RecruiterCandidateStageDto] })
  stages: RecruiterCandidateStageDto[];

  @ApiProperty()
  startedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  completedAt: Date | null;
}
