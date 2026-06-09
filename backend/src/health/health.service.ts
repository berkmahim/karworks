import {
  Injectable,
  Logger,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import IORedis, { type Redis } from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';
import {
  HealthCheckDto,
  LivenessResponseDto,
  ReadinessResponseDto,
} from './dto/health.dto';

/**
 * Liveness + readiness for load balancers / k8s probes.
 *
 * - **Liveness** is cheap and dependency-free: if the event loop can answer,
 *   the process is alive. Probes use it to decide whether to restart the pod.
 * - **Readiness** actually touches the required backing services (Postgres,
 *   and Redis when configured) so the orchestrator stops routing traffic to a
 *   replica whose DB pool or Redis is down instead of serving 500s.
 *
 * Redis is optional (the evaluation queue falls back to in-process when
 * REDIS_URL is unset), so it's only probed when configured. A dedicated
 * lazy client is used so a probe never contends with the BullMQ connections.
 */
@Injectable()
export class HealthService implements OnModuleDestroy {
  private readonly logger = new Logger(HealthService.name);
  private readonly redis: Redis | null;

  constructor(private readonly prisma: PrismaService) {
    const url = process.env.REDIS_URL?.trim();
    this.redis = url
      ? new IORedis(url, {
          lazyConnect: true,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        })
      : null;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
    }
  }

  /** Process is up. Always succeeds when the event loop can respond. */
  liveness(): LivenessResponseDto {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  }

  /**
   * Probe required dependencies. Throws 503 (ServiceUnavailableException) with
   * the same report shape when any check fails, so probes can read the body.
   */
  async readiness(): Promise<ReadinessResponseDto> {
    const checks: HealthCheckDto[] = await Promise.all([
      this.runCheck('database', () => this.pingDatabase()),
      ...(this.redis ? [this.runCheck('redis', () => this.pingRedis())] : []),
    ]);

    const ready = checks.every((c) => c.ok);
    const report: ReadinessResponseDto = {
      status: ready ? 'ok' : 'error',
      checks,
    };
    if (!ready) {
      throw new ServiceUnavailableException(report);
    }
    return report;
  }

  private async pingDatabase(): Promise<void> {
    await this.prisma.$queryRaw`SELECT 1`;
  }

  private async pingRedis(): Promise<void> {
    if (!this.redis) return;
    // ioredis types ping() as Promise<'PONG'>; widen so the runtime guard
    // (a loading replica can reply otherwise) isn't narrowed away to `never`.
    const reply: string = await this.redis.ping();
    if (reply !== 'PONG') {
      throw new Error(`unexpected PING reply: ${reply}`);
    }
  }

  private async runCheck(
    name: string,
    probe: () => Promise<void>,
  ): Promise<HealthCheckDto> {
    try {
      await probe();
      return { name, ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Readiness check "${name}" failed: ${message}`);
      return { name, ok: false, error: message };
    }
  }
}
