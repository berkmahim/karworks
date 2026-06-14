import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Discipline,
  InterviewCategory,
  InterviewDifficulty,
  InterviewStatus,
  Specialization,
} from '@prisma/client';

/**
 * DTO for all outbound interview responses.
 * Exposes only the fields the client needs; never leaks internal join data.
 */
export class InterviewResponseDto {
  @ApiProperty({
    description:
      'UUID of the interview session (used as the room ID for WebSocket streaming)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Clerk userId of the candidate',
    example: 'user_2abc123xyz',
  })
  candidateId: string;

  @ApiPropertyOptional({
    description: 'UUID of the linked JobPosting, if any',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  jobId?: string | null;

  @ApiProperty({
    description: 'Current status of the interview session',
    enum: InterviewStatus,
    example: InterviewStatus.PENDING,
  })
  status: InterviewStatus;

  @ApiProperty({
    enum: InterviewCategory,
    description:
      'Top-level interview kind. TECHNICAL is the technical-skills flow with ' +
      'discipline/specialization populated; LIVE_CODING and HR are the ' +
      'live-coding and behavioural flows.',
    example: InterviewCategory.TECHNICAL,
  })
  category: InterviewCategory;

  @ApiPropertyOptional({
    enum: Discipline,
    description:
      'Broad discipline chosen at session start (Frontend, Backend, …). ' +
      'Null when category is not TECHNICAL.',
  })
  discipline?: Discipline | null;

  @ApiPropertyOptional({
    enum: Specialization,
    description:
      'Specific specialization chosen at session start (React, Java/Spring, …). Null for legacy sessions.',
  })
  specialization?: Specialization | null;

  @ApiPropertyOptional({
    enum: InterviewDifficulty,
    description: 'Difficulty tier chosen at session start.',
  })
  difficulty?: InterviewDifficulty | null;

  // ── Per-interview overrides ─────────────────────────────────────────────

  @ApiPropertyOptional({
    description:
      'Per-interview override for the target role. Null when the candidate did not adjust their profile value.',
  })
  targetRoleOverride?: string | null;

  @ApiPropertyOptional({
    description: 'Per-interview override for the candidate seniority.',
  })
  seniorityOverride?: string | null;

  @ApiPropertyOptional({
    description:
      'Per-interview override for the focused tech stack. Empty array when no override was set.',
    type: [String],
  })
  techStackOverride?: string[];

  @ApiPropertyOptional({
    description:
      'Per-interview override for the spoken language (e.g. "Turkish"). Null when not overridden.',
  })
  languageOverride?: string | null;

  @ApiPropertyOptional({
    description:
      'Single question the agent should focus on for this session. Set on ' +
      'sessions created via "Try this question again" on a prior scorecard. ' +
      'Null on normal sessions. Surfaced to the agent as a dynamic_variable.',
  })
  practiceQuestion?: string | null;

  @ApiPropertyOptional({
    description:
      'UUID of the interview the practice question came from. Null on ' +
      'normal (non-retry) sessions.',
  })
  practiceQuestionSourceInterviewId?: string | null;

  @ApiPropertyOptional({
    description:
      'Optional JD the candidate pasted on the picker. Stored verbatim; ' +
      'the live agent only sees the first 1500 chars.',
  })
  targetJobDescription?: string | null;

  @ApiPropertyOptional({
    description:
      'Server-generated outline for THIS specific session. Shape: ' +
      '`{ subareas: SubArea[], maxFollowupsPerSubarea: number, rationale: string }`. ' +
      'Null when plan generation has not run yet — the dynamic-variable ' +
      'builder falls back to the static specialization-keyed outlines.',
    type: 'object',
    additionalProperties: true,
  })
  generatedPlan?: GeneratedInterviewPlanDto | null;

  @ApiPropertyOptional({
    description:
      'UUID of the parent SequentialInterview when this row is one of ' +
      'three stages in a sequential flow. Null on standalone interviews.',
  })
  sequentialInterviewId?: string | null;

  @ApiPropertyOptional({
    enum: ['hr', 'technical', 'ai_usage', 'english', 'coding'],
    description:
      'Which stage of the sequential flow this row represents. Null on ' +
      'standalone interviews. Frontend uses this to swap completion ' +
      'CTAs to route back to the overview.',
  })
  sequentialStage?:
    | 'hr'
    | 'technical'
    | 'ai_usage'
    | 'english'
    | 'coding'
    | null;

  @ApiPropertyOptional({
    type: [String],
    description:
      'For LIVE_CODING interviews: the problem(s) assigned to this ' +
      'session by the auto-assign / plan-generator path. The coding ' +
      'page reads selectedProblemIds[0] as a fallback when no ' +
      '?problemId= query param is present.',
  })
  selectedProblemIds?: string[];

  @ApiPropertyOptional({
    description:
      'For AI_USAGE interviews: selected scenario and typed candidate responses.',
    type: 'object',
    additionalProperties: true,
  })
  aiUsageSubmission?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    description:
      'For ENGLISH_PROFICIENCY interviews: MCQ answers, grading, and question metadata.',
    type: 'object',
    additionalProperties: true,
  })
  englishMcqAttempt?: Record<string, unknown> | null;

  @ApiProperty({
    description:
      'True when a live voice conversation has been captured for this interview. ' +
      'The raw provider conversation id is intentionally not exposed to clients.',
    example: true,
  })
  hasConversation: boolean;

  @ApiProperty({
    description: 'ISO timestamp of session creation',
    example: '2026-04-15T10:00:00.000Z',
  })
  createdAt: Date;
}

/**
 * Sub-DTO documenting the shape persisted in `generatedPlan`. We declare a
 * concrete class so Swagger / class-transformer have a real type to point
 * at; runtime we still store as Json for schema-evolution flexibility.
 */
export class GeneratedInterviewSubareaDto {
  @ApiProperty({ description: 'Short title shown in the prompt outline.' })
  title: string;

  @ApiProperty({
    description: 'One sentence describing what the agent is probing for.',
  })
  focus: string;
}

export class GeneratedInterviewPlanDto {
  @ApiProperty({
    type: [GeneratedInterviewSubareaDto],
    description: 'Ordered subareas the agent will cover.',
  })
  subareas: GeneratedInterviewSubareaDto[];

  @ApiProperty({
    description: 'Per-subarea follow-up cap, calibrated to the time budget.',
    example: 2,
  })
  maxFollowupsPerSubarea: number;

  @ApiProperty({
    description:
      'One-paragraph summary of how the plan reconciles CV against JD. ' +
      'Shown on the preview screen so the candidate can sanity-check.',
  })
  rationale: string;
}
