import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthService } from './health.service';
import { LivenessResponseDto, ReadinessResponseDto } from './dto/health.dto';

/**
 * Unauthenticated health probes for infra (load balancer / k8s). No auth guard
 * by design — probes run without credentials — and throttling is skipped so a
 * tight probe interval is never rate-limited.
 */
@ApiTags('health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe — the process is up' })
  @ApiResponse({ status: 200, type: LivenessResponseDto })
  liveness(): LivenessResponseDto {
    return this.health.liveness();
  }

  @Get('ready')
  @ApiOperation({
    summary: 'Readiness probe — required dependencies are reachable',
  })
  @ApiResponse({ status: 200, type: ReadinessResponseDto })
  @ApiResponse({ status: 503, description: 'A dependency is unavailable' })
  readiness(): Promise<ReadinessResponseDto> {
    return this.health.readiness();
  }
}
