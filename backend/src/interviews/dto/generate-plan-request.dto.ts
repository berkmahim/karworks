import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Body for `POST /interviews/:id/plan/generate`.
 *
 * Single optional field: `timeBudgetMinutes`. The plan generator uses it
 * to decide subarea count + follow-up cap. Defaults to 30 (the typical
 * mid-length practice session).
 */
export class GeneratePlanRequestDto {
  @ApiPropertyOptional({
    description:
      "Target session length in minutes. Drives the generated plan's " +
      'subarea count and follow-up cap. Clamped to [5, 60].',
    example: 30,
    minimum: 5,
    maximum: 60,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(60)
  timeBudgetMinutes?: number;
}
