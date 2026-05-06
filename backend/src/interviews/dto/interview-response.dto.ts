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
      "Null on normal sessions. Surfaced to the agent as a dynamic_variable.",
  })
  practiceQuestion?: string | null;

  @ApiPropertyOptional({
    description:
      "UUID of the interview the practice question came from. Null on " +
      'normal (non-retry) sessions.',
  })
  practiceQuestionSourceInterviewId?: string | null;

  @ApiProperty({
    description: 'ISO timestamp of session creation',
    example: '2026-04-15T10:00:00.000Z',
  })
  createdAt: Date;
}
