import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Query params for `GET /recruiter/audit`.
 *
 * Every filter is optional. Filters are AND-ed on the server. `from`/`to`
 * are inclusive on both ends. `page` is 1-indexed; `pageSize` is clamped to
 * [1, 200] to bound the DB read and the CSV export.
 */
export class ListAuditLogDto {
  @ApiPropertyOptional({
    description: 'Filter by audit action string (exact match).',
    example: 'candidate.status.update',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  action?: string;

  @ApiPropertyOptional({
    description: 'Filter by actor Clerk user id (exact match).',
    example: 'user_2abc123',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  actorUserId?: string;

  @ApiPropertyOptional({
    description: 'Filter by target type (exact match).',
    example: 'SequentialInterview',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  targetType?: string;

  @ApiPropertyOptional({
    description:
      'Free-text search against the action, target type, or ' +
      'target id (case-insensitive substring match).',
    example: 'export',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    description: 'Lower bound on createdAt (inclusive), ISO-8601.',
    example: '2025-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsISO8601()
  from?: string;

  @ApiPropertyOptional({
    description: 'Upper bound on createdAt (inclusive), ISO-8601.',
    example: '2025-12-31T23:59:59.999Z',
  })
  @IsOptional()
  @IsISO8601()
  to?: string;

  @ApiPropertyOptional({
    description: '1-indexed page number (default 1).',
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Page size, clamped to [1, 200] (default 50).',
    example: 50,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize?: number;
}
