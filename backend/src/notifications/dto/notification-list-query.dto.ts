import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Query string for the notification list. Both fields are optional: the
 * default is the 30 newest notifications (read + unread).
 */
export class NotificationListQueryDto {
  @ApiPropertyOptional({
    description: 'When true, only return unread notifications.',
    default: false,
  })
  @IsOptional()
  // Query params arrive as strings; coerce the canonical truthy spellings.
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  unreadOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Max rows to return (1-100).',
    default: 30,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
