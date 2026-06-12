import { ApiProperty } from '@nestjs/swagger';

/** Evaluation queue depth, per backend. */
export class QueueStatsDto {
  @ApiProperty({ enum: ['bullmq', 'in-process'] })
  backend: 'bullmq' | 'in-process';

  @ApiProperty({ description: 'Jobs waiting to be picked up.' })
  waiting: number;

  @ApiProperty({ description: 'Jobs currently being processed.' })
  active: number;

  @ApiProperty({ description: 'Jobs scheduled for a later attempt.' })
  delayed: number;

  @ApiProperty({ description: 'Jobs BullMQ retained as failed.' })
  failed: number;
}

/** One interview whose evaluation exhausted its retries. */
export class FailedEvaluationDto {
  @ApiProperty({ description: 'Interview id.' })
  interviewId: string;

  @ApiProperty({ description: 'Candidate Clerk user id.' })
  candidateId: string;

  @ApiProperty({ nullable: true, description: 'Candidate email.' })
  candidateEmail: string | null;

  @ApiProperty({ nullable: true, description: 'Last failure reason.' })
  error: string | null;

  @ApiProperty({ description: 'Evaluation attempts consumed.' })
  attempts: number;

  @ApiProperty({ description: 'When the interview was created.' })
  createdAt: Date;
}

/** Counts of interviews by evaluation lifecycle state. */
export class EvaluationStatusCountsDto {
  @ApiProperty()
  queued: number;

  @ApiProperty()
  processing: number;

  @ApiProperty()
  failed: number;

  @ApiProperty()
  completed: number;
}

export class SystemHealthDto {
  @ApiProperty({ type: QueueStatsDto })
  queue: QueueStatsDto;

  @ApiProperty({ type: EvaluationStatusCountsDto })
  evaluations: EvaluationStatusCountsDto;

  @ApiProperty({ type: [FailedEvaluationDto] })
  recentFailures: FailedEvaluationDto[];
}

export class RequeueResultDto {
  @ApiProperty({ description: 'Interview id that was re-enqueued.' })
  interviewId: string;

  @ApiProperty({ description: 'Evaluation status after the requeue call.' })
  status: string;
}
