import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Notification, NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationResponseDto } from './dto/notification-response.dto';
import {
  MarkAllReadResponseDto,
  UnreadCountResponseDto,
} from './dto/notification-actions.dto';

/** Input shape for {@link NotificationsService.notify}. */
export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  /** Optional in-app relative path the bell deep-links to. */
  link?: string | null;
}

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

/**
 * Owns the candidate in-app notification center. Other services call
 * {@link notify} to fan out events (scorecard ready, career report ready,
 * skill milestone). Reads are always scoped to the authenticated Clerk
 * subject so one candidate can never see another's notifications.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: NotificationsGateway,
  ) {}

  /**
   * Best-effort create. Notification delivery is a side effect of other
   * flows (evaluation completion, report generation) and must NEVER break
   * the originating transaction — so every failure is swallowed and logged
   * rather than thrown. Returns the created row, or null if persistence
   * failed.
   */
  async notify(input: CreateNotificationInput): Promise<Notification | null> {
    try {
      const row = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          type: input.type,
          title: input.title,
          body: input.body,
          link: input.link ?? null,
        },
      });
      const unread = await this.unreadCount(input.userId);
      this.realtime?.emitNotification(input.userId, this.toDto(row), unread);
      return row;
    } catch (error) {
      this.logger.warn(
        `Failed to create ${input.type} notification for user ` +
          `${input.userId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
      );
      return null;
    }
  }

  /**
   * Push a live interview/evaluation status change to the owner's realtime
   * room. Best-effort and side-effect only: when no socket gateway is wired
   * (tests, single-node without sockets) this is a no-op and callers keep
   * relying on the REST status poll. Never throws.
   */
  emitInterviewStatus(
    userId: string,
    payload: { interviewId: string; status: string; evaluationStatus?: string },
  ): void {
    this.realtime?.emitInterviewStatus(userId, payload);
  }

  /** List the caller's notifications, newest first. */
  async list(
    userId: string,
    options: { unreadOnly?: boolean; limit?: number } = {},
  ): Promise<NotificationResponseDto[]> {
    const take = Math.min(
      Math.max(options.limit ?? DEFAULT_LIMIT, 1),
      MAX_LIMIT,
    );
    const rows = await this.prisma.notification.findMany({
      where: {
        userId,
        ...(options.unreadOnly ? { readAt: null } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take,
    });
    return rows.map((row) => this.toDto(row));
  }

  /** Count the caller's unread notifications. */
  async unreadCount(userId: string): Promise<UnreadCountResponseDto> {
    const unread = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });
    return { unread };
  }

  /**
   * Flip one notification to read. Scoped by userId so a candidate can only
   * mark their own; a foreign or missing id is a 404 (no existence leak).
   * Idempotent — re-reading an already-read row is a no-op success.
   */
  async markRead(userId: string, id: string): Promise<NotificationResponseDto> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found');
    }
    if (existing.readAt) {
      return this.toDto(existing);
    }
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });
    return this.toDto(updated);
  }

  /** Flip every unread notification for the caller to read. */
  async markAllRead(userId: string): Promise<MarkAllReadResponseDto> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }

  private toDto(row: Notification): NotificationResponseDto {
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      link: row.link,
      read: row.readAt !== null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
