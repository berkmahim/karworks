import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Optional `jobId` filter for the recruiter analytics endpoint. When
 * supplied, every panel in the response is scoped to that posting.
 */
export class RecruiterAnalyticsQueryDto {
  @ApiPropertyOptional({
    description:
      'Restrict the analytics response to a single posting. The posting ' +
      'must belong to the caller’s organization or the response is empty.',
    example: '11111111-2222-3333-4444-555555555555',
  })
  @IsOptional()
  @IsUUID()
  jobId?: string;
}
