import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EvaluationStatus } from '@prisma/client';

/**
 * Detached-evaluation status for an interview. Returned by the enqueue
 * endpoint (POST /interviews/:id/evaluate) and the status poll
 * (GET /interviews/:id/evaluation/status). The results page uses `status` to
 * choose between "scoring…", the scorecard, and a Retry affordance.
 */
export class EvaluationStatusDto {
  @ApiProperty({
    enum: EvaluationStatus,
    description:
      'Where the background evaluation pipeline is for this interview.',
    example: EvaluationStatus.QUEUED,
  })
  status: EvaluationStatus;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Human-readable failure reason when status is FAILED; null otherwise.',
  })
  error: string | null;

  @ApiProperty({
    description: 'How many times the worker has attempted this evaluation.',
    example: 1,
  })
  attempts: number;
}
