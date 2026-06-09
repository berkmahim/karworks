import { ServiceUnavailableException } from '@nestjs/common';
import { DeepMockProxy, mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaService } from '../prisma/prisma.service';
import { HealthService } from './health.service';

/** Minimal shape of the private redis client we stub in the redis-branch test. */
type RedisProbe = { ping: () => Promise<string>; quit: () => Promise<string> };

describe('HealthService', () => {
  let prisma: DeepMockProxy<PrismaService>;
  let service: HealthService;
  const ORIGINAL_REDIS_URL = process.env.REDIS_URL;

  beforeEach(() => {
    delete process.env.REDIS_URL; // default: no redis configured
    prisma = mockDeep<PrismaService>();
    service = new HealthService(prisma);
  });

  afterEach(() => {
    mockReset(prisma);
    if (ORIGINAL_REDIS_URL === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = ORIGINAL_REDIS_URL;
  });

  describe('liveness', () => {
    it('reports ok with a non-negative uptime', () => {
      const result = service.liveness();
      expect(result.status).toBe('ok');
      expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
    });
  });

  describe('readiness', () => {
    it('returns ok when the database responds (no redis configured)', async () => {
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }] as never);

      const report = await service.readiness();

      expect(report.status).toBe('ok');
      expect(report.checks).toEqual([{ name: 'database', ok: true }]);
    });

    it('throws 503 with the failing check when the database is down', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));

      await expect(service.readiness()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      try {
        await service.readiness();
      } catch (error) {
        const response = (error as ServiceUnavailableException).getResponse();
        expect(response).toMatchObject({
          status: 'error',
          checks: [
            { name: 'database', ok: false, error: 'connection refused' },
          ],
        });
      }
    });

    it('also probes redis when REDIS_URL is configured', async () => {
      process.env.REDIS_URL = 'redis://localhost:6379';
      const redisService = new HealthService(prisma);
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }] as never);
      const ping = jest.fn<Promise<string>, []>().mockResolvedValue('PONG');
      (redisService as unknown as { redis: RedisProbe }).redis = {
        ping,
        quit: jest.fn<Promise<string>, []>().mockResolvedValue('OK'),
      };

      const report = await redisService.readiness();

      expect(ping).toHaveBeenCalledTimes(1);
      expect(report.status).toBe('ok');
      expect(report.checks.map((c) => c.name)).toEqual(['database', 'redis']);
      await redisService.onModuleDestroy().catch(() => undefined);
    });

    it('fails readiness when redis does not reply PONG', async () => {
      process.env.REDIS_URL = 'redis://localhost:6379';
      const redisService = new HealthService(prisma);
      prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }] as never);
      (redisService as unknown as { redis: RedisProbe }).redis = {
        ping: jest.fn<Promise<string>, []>().mockResolvedValue('LOADING'),
        quit: jest.fn<Promise<string>, []>().mockResolvedValue('OK'),
      };

      await expect(redisService.readiness()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      await redisService.onModuleDestroy().catch(() => undefined);
    });
  });
});
