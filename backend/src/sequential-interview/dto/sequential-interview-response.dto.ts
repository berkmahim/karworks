import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  SequentialInterviewStatus,
} from '@prisma/client';

/**
 * Per-stage summary returned inside the sequential response. Same shape
 * for all three stages — the frontend's overview page renders three
 * cards from this. `score` is null until the stage has been scored,
 * then becomes a number once its scoring pipeline finishes.
 */
export class SequentialStageDto {
  @ApiProperty({
    enum: ['hr', 'technical', 'coding'],
    description: 'Which slot of the sequential flow this stage occupies.',
  })
  stage: 'hr' | 'technical' | 'coding';

  @ApiProperty({
    description:
      'UUID of the child Interview row backing this stage. The ' +
      'overview page deep-links to /interview/[id] (technical) or ' +
      '/interview/[id]/coding (coding) using this id.',
  })
  interviewId: string;

  @ApiProperty({ enum: InterviewCategory })
  category: InterviewCategory;

  @ApiProperty({ enum: InterviewStatus })
  status: InterviewStatus;

  @ApiPropertyOptional({
    description:
      "Stage score 0-100. Null when the stage hasn't been scored yet. " +
      'HR and technical both read from InterviewEvaluation.overallScore ' +
      'once their voice session has been evaluated. Coding is derived ' +
      'from the latest isFinal submissions.',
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

  @ApiProperty({ enum: InterviewDifficulty })
  difficulty: InterviewDifficulty;

  @ApiPropertyOptional({
    description:
      'Preferred programming language for the coding stage. The ' +
      'overview page passes this through to the coding room as ' +
      '`?lang=` so the editor opens in the candidate-chosen language. ' +
      'Null falls back to JavaScript.',
    enum: ['javascript', 'typescript', 'python'],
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
      'at least one stage scores. All three stages (HR, technical and ' +
      'coding) feed this average.',
    example: 78,
  })
  combinedScore: number | null;

  @ApiProperty({
    description:
      'The three stages, keyed by name so the frontend can render ' +
      'them directly. We could have used an array but the keyed shape ' +
      'reads more naturally on the receiving side.',
  })
  stages: {
    hr: SequentialStageDto;
    technical: SequentialStageDto;
    coding: SequentialStageDto;
  };

  @ApiPropertyOptional({
    enum: ['hr', 'technical', 'coding'],
    description:
      'Which stage the candidate should head into next. Null when ' +
      'every stage has been scored. The UI uses this to choose which ' +
      'stage card gets the primary CTA.',
  })
  nextStage: 'hr' | 'technical' | 'coding' | null;
}
