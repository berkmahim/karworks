import { Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import type { INestApplicationContext } from '@nestjs/common';
import type { ServerOptions } from 'socket.io';

/**
 * Socket.IO adapter that fans realtime events across API replicas through
 * Redis. It is optional: when REDIS_URL is unset the app keeps Socket.IO's
 * in-memory adapter, which is correct for local development and single-node
 * deploys.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly logger = new Logger(RedisIoAdapter.name);
  private adapterConstructor?: ReturnType<typeof createAdapter>;

  static async create(
    app: INestApplicationContext,
  ): Promise<RedisIoAdapter | null> {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) return null;

    const adapter = new RedisIoAdapter(app);
    try {
      const pubClient = new Redis(redisUrl, { maxRetriesPerRequest: null });
      const subClient = pubClient.duplicate();
      await Promise.all([pubClient.ping(), subClient.ping()]);
      adapter.adapterConstructor = createAdapter(pubClient, subClient);
      adapter.logger.log('Realtime Redis adapter enabled');
      return adapter;
    } catch (error) {
      adapter.logger.warn(
        `Realtime Redis adapter unavailable; falling back to in-memory sockets: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  createIOServer(port: number, options?: ServerOptions): unknown {
    const server: unknown = super.createIOServer(port, options);
    if (this.adapterConstructor && this.isSocketServer(server)) {
      server.adapter(this.adapterConstructor);
    }
    return server;
  }

  private isSocketServer(
    value: unknown,
  ): value is { adapter: (adapter: ReturnType<typeof createAdapter>) => void } {
    return (
      typeof value === 'object' &&
      value !== null &&
      'adapter' in value &&
      typeof (value as { adapter?: unknown }).adapter === 'function'
    );
  }
}
