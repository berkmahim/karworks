import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/** Request contract for preparing a live voice room before provider connect. */
export class PrepareInterviewRoomDto {
  @ApiPropertyOptional({
    description:
      'Target live-session duration used to size the tailored question plan.',
    minimum: 5,
    maximum: 60,
    default: 30,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(60)
  timeBudgetMinutes?: number;
}
