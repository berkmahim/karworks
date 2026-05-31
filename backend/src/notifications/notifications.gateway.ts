import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { verifyToken } from '@clerk/backend';
import { Server, Socket } from 'socket.io';
import { resolveCorsOrigin } from '../common/config/production-env';
import { NotificationResponseDto } from './dto/notification-response.dto';
import { UnreadCountResponseDto } from './dto/notification-actions.dto';

type ClientToServerEvents = Record<string, never>;

interface ServerToClientEvents {
  'notification:new': (payload: NotificationResponseDto) => void;
  'notification:unread': (payload: UnreadCountResponseDto) => void;
  'interview:status': (payload: {
    interviewId: string;
    status: string;
    evaluationStatus?: string;
  }) => void;
}

interface SocketData {
  userId?: string;
  orgId?: string;
}

type RealtimeServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;
type RealtimeSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>;

/**
 * Authenticated Socket.IO gateway for low-latency UI updates. Clients connect
 * with a Clerk JWT in `handshake.auth.token`; successful sockets join user and
 * org rooms so producers can fan out without knowing connection ids.
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: {
    origin: resolveCorsOrigin(),
    credentials: true,
  },
})
export class NotificationsGateway implements OnGatewayConnection {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  private server?: RealtimeServer;

  async handleConnection(client: RealtimeSocket): Promise<void> {
    const token = this.extractToken(client);
    if (!token) {
      this.logger.warn('Realtime socket rejected: missing Clerk token');
      client.disconnect(true);
      return;
    }

    try {
      const payload = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
      const p = payload as Record<string, unknown> & {
        o?: { id?: string; rol?: string };
      };
      const userId = typeof p.sub === 'string' ? p.sub : null;
      if (!userId) {
        client.disconnect(true);
        return;
      }
      const orgId = (p.org_id as string | undefined) ?? p.o?.id ?? undefined;

      client.data.userId = userId;
      client.data.orgId = orgId;
      await client.join(this.userRoom(userId));
      if (orgId) await client.join(this.orgRoom(orgId));
    } catch (error) {
      this.logger.warn(
        `Realtime socket rejected: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      client.disconnect(true);
    }
  }

  emitNotification(
    userId: string,
    notification: NotificationResponseDto,
    unread: UnreadCountResponseDto,
  ): void {
    this.server
      ?.to(this.userRoom(userId))
      .emit('notification:new', notification);
    this.server?.to(this.userRoom(userId)).emit('notification:unread', unread);
  }

  emitInterviewStatus(
    userId: string,
    payload: { interviewId: string; status: string; evaluationStatus?: string },
  ): void {
    this.server?.to(this.userRoom(userId)).emit('interview:status', payload);
  }

  private extractToken(client: RealtimeSocket): string | null {
    const auth = client.handshake.auth as Record<string, unknown>;
    const authToken = auth.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken;
    }
    const header = client.handshake.headers.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice(7);
    }
    return null;
  }

  private userRoom(userId: string): string {
    return `user:${userId}`;
  }

  private orgRoom(orgId: string): string {
    return `org:${orgId}`;
  }
}
