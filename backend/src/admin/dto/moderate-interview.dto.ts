import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Payload for an admin moderation decision on a single interview. When
 * `flagged` is false any existing reason is cleared.
 */
export class ModerateInterviewDto {
  @ApiProperty({
    description: 'Whether the interview should be flagged for review.',
    example: true,
  })
  @IsBoolean()
  flagged: boolean;

  @ApiPropertyOptional({
    description:
      'Optional human-readable reason for the flag. Ignored (and cleared) when `flagged` is false.',
    example: 'Suspected impersonation — multiple faces detected.',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/** A currently-flagged interview row for the moderation queue. */
export class FlaggedInterviewDto {
  @ApiProperty({ description: 'Interview id.' })
  id: string;

  @ApiProperty({ description: 'Candidate Clerk user id.' })
  candidateId: string;

  @ApiProperty({ nullable: true, description: 'Candidate email.' })
  candidateEmail: string | null;

  @ApiProperty({ description: 'Interview category.' })
  category: string;

  @ApiProperty({ description: 'Interview lifecycle status.' })
  status: string;

  @ApiProperty({ nullable: true, description: 'Reason recorded at flag time.' })
  flagReason: string | null;

  @ApiProperty()
  createdAt: Date;
}

/**
 * The post-moderation state of an interview returned to the admin panel.
 */
export class ModerationResultDto {
  @ApiProperty({ description: 'Interview id.' })
  id: string;

  @ApiProperty({ description: 'Whether the interview is currently flagged.' })
  flagged: boolean;

  @ApiPropertyOptional({
    description: 'Current flag reason, or null when not flagged.',
    nullable: true,
  })
  flagReason: string | null;
}
