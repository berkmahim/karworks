import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  CandidatePipelineStatus,
  SequentialInterviewStatus,
} from '@prisma/client';
import { CodingIntegritySignalsDto } from '../../coding-interview/dto/integrity-signals.dto';

/** One skill axis on a stage scorecard. */
export class RecruiterStageSkillDto {
  @ApiProperty({ example: 'Communication' })
  skill: string;

  @ApiProperty({ example: 78 })
  score: number;
}

/** A single stage's scorecard within a candidate's pipeline. */
export class RecruiterStageScorecardDto {
  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: InterviewStatus })
  status: InterviewStatus;

  @ApiPropertyOptional({ nullable: true })
  interviewId: string | null;

  @ApiPropertyOptional({ nullable: true, example: 82 })
  score: number | null;

  @ApiProperty({ type: [String] })
  pros: string[];

  @ApiProperty({ type: [String] })
  cons: string[];

  @ApiPropertyOptional({ nullable: true })
  detailedFeedback: string | null;

  @ApiProperty({ type: [RecruiterStageSkillDto] })
  skillRatings: RecruiterStageSkillDto[];

  @ApiPropertyOptional({
    type: CodingIntegritySignalsDto,
    nullable: true,
    description:
      'Live-coding integrity summary. Null for non-coding stages or when no final submission exists.',
  })
  integrity: CodingIntegritySignalsDto | null;
}

/**
 * Full recruiter-facing detail for one candidate pipeline: the rolled-up
 * header plus a scorecard per completed stage. Org-scoped — only returned for
 * flows belonging to the caller's organization.
 */
export class RecruiterCandidateDetailDto {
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

  @ApiProperty()
  startedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  completedAt: Date | null;

  @ApiProperty({ type: [RecruiterStageScorecardDto] })
  stages: RecruiterStageScorecardDto[];
}
