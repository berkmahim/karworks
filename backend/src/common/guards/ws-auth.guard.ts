import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { verifyToken } from '@clerk/backend';
import { Socket } from 'socket.io';
import { WsException } from '@nestjs/websockets';

/**
 * WsAuthGuard validates Clerk JWTs for WebSocket connections.
 *
 * The client must pass the session token in the Socket.IO handshake auth
 * object: `{ auth: { token: "<clerk_session_token>" } }`.
 *
 * On success the decoded payload is attached to `socket.data.auth` so
 * gateway handlers can access `userId` and `sessionId` without re-verifying.
 */
@Injectable()
export class WsAuthGuard implements CanActivate {
  private readonly logger = new Logger(WsAuthGuard.name);

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client: Socket = context.switchToWs().getClient<Socket>();
    const token: string | undefined =
      client.handshake.auth?.token ??
      (client.handshake.headers['authorization'] as string | undefined)?.replace(
        'Bearer ',
        '',
      );

    if (!token) {
      this.logger.warn(`Connection refused — no token (socketId=${client.id})`);
      throw new WsException('No authentication token provided');
    }

    try {
      const payload = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
      // Attach decoded auth to socket.data so gateway handlers can read it
      client.data.auth = payload;
      return true;
    } catch (error) {
      this.logger.error(
        `Token verification failed (socketId=${client.id})`,
        error,
      );
      throw new WsException('Invalid or expired token');
    }
  }
}
