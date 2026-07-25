import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  SequentialInterviewStatus,
} from '@prisma/client';
import { SUPPORTED_LANGUAGES } from '../../coding-interview/executor.types';

/**
 * Per-stage summary returned inside the sequential response. Same shape
 * for every stage — the frontend's overview page renders cards from
 * this. `score` is null until the stage has been scored, then becomes
 * a number once its scoring pipeline finishes.
 */
export class SequentialStageDto {
  @ApiProperty({
    enum: ['hr', 'technical', 'ai_usage', 'english', 'coding'],
    description: 'Which slot of the sequential flow this stage occupies.',
  })
  stage: 'hr' | 'technical' | 'ai_usage' | 'english' | 'coding';

  @ApiProperty({
    description:
      'UUID of the child Interview row backing this stage. The ' +
      'overview page deep-links to /interview/[id] (technical) or ' +
      'the relevant typed/coding room using this id.',
  })
  interviewId: string;

  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: InterviewStatus })
  status: InterviewStatus;

  @ApiPropertyOptional({
    description:
      "Stage score 0-100. Null when the stage hasn't been scored yet. " +
      'Voice and typed stages read from InterviewEvaluation.overallScore. ' +
      'Coding is derived from the latest isFinal submissions.',
  })
  score: number | null;
}

/**
 * Top-level response for `GET /sequential-interviews/:id` and the
 * `POST` create.
 */
export class SequentialInterviewResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  candidateId: string;

  @ApiProperty({ enum: SequentialInterviewStatus })
  status: SequentialInterviewStatus;

  @ApiPropertyOptional()
  targetJobDescription: string | null;

  @ApiPropertyOptional({
    description:
      'Candidate-authored guidance shared across a self-serve pipeline. Null ' +
      'for recruiter job pipelines.',
  })
  customInstructions: string | null;

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiPropertyOptional({
    description:
      'Preferred programming language for the coding stage. The ' +
      'overview page passes this through to the coding room as ' +
      '`?lang=` so the editor opens in the candidate-chosen language. ' +
      'Null falls back to JavaScript.',
    enum: SUPPORTED_LANGUAGES,
  })
  codingLanguage: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({
    description:
      'Set the first time the flow transitions to COMPLETED. Null ' +
      "while it's IN_PROGRESS or if it was ABANDONED.",
  })
  completedAt: Date | null;

  @ApiPropertyOptional({
    description:
      'Arithmetic mean of stage scores that have a value. Null until ' +
      'at least one stage scores. Every configured stage feeds this average.',
    example: 78,
  })
  combinedScore: number | null;

  @ApiPropertyOptional({
    description:
      'Set on recruiter magic-link flows — the JobPosting this pipeline ' +
      'belongs to. Null on candidate self-serve flows.',
  })
  jobId: string | null;

  @ApiProperty({
    enum: InterviewCategory,
    isArray: true,
    description:
      'The stages this flow actually runs, in execution order. Full ' +
      'self-serve flows list every available stage; recruiter flows list the subset ' +
      'the posting configured. Use this to know which of the keyed ' +
      '`stages` slots below are real vs. placeholder.',
  })
  configuredStages: InterviewCategory[];

  @ApiProperty({
    description:
      'Stage slots keyed by name so the frontend can render them ' +
      'directly. A slot NOT in `configuredStages` is a placeholder ' +
      '(empty interviewId, PENDING) — do not link to it.',
  })
  stages: {
    hr: SequentialStageDto;
    technical: SequentialStageDto;
    ai_usage: SequentialStageDto;
    english: SequentialStageDto;
    coding: SequentialStageDto;
  };

  @ApiPropertyOptional({
    enum: ['hr', 'technical', 'ai_usage', 'english', 'coding'],
    description:
      'Which stage the candidate should head into next. Null when ' +
      'every stage has been scored. The UI uses this to choose which ' +
      'stage card gets the primary CTA.',
  })
  nextStage: 'hr' | 'technical' | 'ai_usage' | 'english' | 'coding' | null;
}
