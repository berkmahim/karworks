import { ApiProperty } from '@nestjs/swagger';

/** One dependency probe result inside a readiness report. */
export class HealthCheckDto {
  @ApiProperty({ description: 'Dependency name.', example: 'database' })
  name: string;

  @ApiProperty({ description: 'Whether the dependency is reachable.' })
  ok: boolean;

  @ApiProperty({
    description: 'Failure detail when the check did not pass.',
    required: false,
    nullable: true,
  })
  error?: string;
}

/** Liveness probe payload — the process is up and serving. */
export class LivenessResponseDto {
  @ApiProperty({ enum: ['ok'], example: 'ok' })
  status: 'ok';

  @ApiProperty({ description: 'Process uptime in seconds.', example: 1234 })
  uptimeSeconds: number;
}

/** Readiness probe payload — required dependencies were probed. */
export class ReadinessResponseDto {
  @ApiProperty({ enum: ['ok', 'error'], example: 'ok' })
  status: 'ok' | 'error';

  @ApiProperty({ type: [HealthCheckDto] })
  checks: HealthCheckDto[];
}
