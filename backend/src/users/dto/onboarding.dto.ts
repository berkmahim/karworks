import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * Partial update of the caller's first-run onboarding tour state. Both flags
 * are optional and additive — passing `completed: true` stamps `completedAt`,
 * `dismissed: true` stamps `dismissedAt`; omitted flags leave their timestamp
 * untouched. The userId is always the Clerk JWT subject, never the body.
 */
export class UpdateOnboardingDto {
  @ApiPropertyOptional({
    description: 'Mark the tour as completed (the user finished every step).',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiPropertyOptional({
    description: 'Mark the tour as dismissed (the user skipped or closed it).',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  dismissed?: boolean;
}

/** The persisted onboarding state. Null timestamps ⇒ the tour auto-runs. */
export class OnboardingStateDto {
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO timestamp the tour was completed, or null.',
    example: '2026-06-01T10:00:00.000Z',
  })
  completedAt: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'ISO timestamp the tour was dismissed, or null.',
    example: null,
  })
  dismissedAt: string | null;
}
