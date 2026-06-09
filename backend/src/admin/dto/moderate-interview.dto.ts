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
