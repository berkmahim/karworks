import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { mock, mockDeep, mockReset } from 'jest-mock-extended';
import { Notification, NotificationType } from '@prisma/client';
import { NotificationsService } from './notifications.service';
import { NotificationsGateway } from './notifications.gateway';
import { PrismaService } from '../prisma/prisma.service';

const MOCK_USER_ID = 'user_abc123';
const MOCK_NOTIFICATION_ID = '11111111-1111-1111-1111-111111111111';
const FIXED_DATE = new Date('2026-05-29T12:00:00.000Z');

function makeMockNotification(
  overrides: Partial<Notification> = {},
): Notification {
  return {
    id: MOCK_NOTIFICATION_ID,
    userId: MOCK_USER_ID,
    type: NotificationType.EVALUATION_READY,
    title: 'Your scorecard is ready',
    body: 'Your interview was scored 74/100.',
    link: '/interview/abc/results',
    readAt: null,
    createdAt: FIXED_DATE,
    ...overrides,
  };
}

describe('NotificationsService', () => {
  let service: NotificationsService;
  const mockPrismaService = mockDeep<PrismaService>();
  const mockGateway = mock<NotificationsGateway>();

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationsGateway, useValue: mockGateway },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
    jest.clearAllMocks();
    mockReset(mockPrismaService);
    mockReset(mockGateway);
    mockPrismaService.notification.count.mockResolvedValue(1);
  });

  // ── notify (best-effort fan-out) ──────────────────────────────────────────

  describe('notify', () => {
    it('creates a notification and returns the row', async () => {
      const row = makeMockNotification();
      mockPrismaService.notification.create.mockResolvedValue(row);

      const result = await service.notify({
        userId: MOCK_USER_ID,
        type: NotificationType.EVALUATION_READY,
        title: 'Your scorecard is ready',
        body: 'Your interview was scored 74/100.',
        link: '/interview/abc/results',
      });

      expect(result).toBe(row);
      expect(mockPrismaService.notification.create).toHaveBeenCalledWith({
        data: {
          userId: MOCK_USER_ID,
          type: NotificationType.EVALUATION_READY,
          title: 'Your scorecard is ready',
          body: 'Your interview was scored 74/100.',
          link: '/interview/abc/results',
        },
      });
      expect(mockGateway.emitNotification).toHaveBeenCalledWith(
        MOCK_USER_ID,
        expect.objectContaining({ id: MOCK_NOTIFICATION_ID }),
        { unread: 1 },
      );
    });

    it('defaults a missing link to null', async () => {
      mockPrismaService.notification.create.mockResolvedValue(
        makeMockNotification({ link: null }),
      );

      await service.notify({
        userId: MOCK_USER_ID,
        type: NotificationType.GENERIC,
        title: 'Heads up',
        body: 'Something happened.',
      });

      expect(mockPrismaService.notification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ link: null }),
      });
    });

    it('swallows persistence errors and returns null (never throws)', async () => {
      mockPrismaService.notification.create.mockRejectedValue(
        new Error('db down'),
      );

      await expect(
        service.notify({
          userId: MOCK_USER_ID,
          type: NotificationType.GENERIC,
          title: 'x',
          body: 'y',
        }),
      ).resolves.toBeNull();
    });
  });

  // ── list ──────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('returns mapped DTOs newest-first with the default limit', async () => {
      mockPrismaService.notification.findMany.mockResolvedValue([
        makeMockNotification(),
      ]);

      const result = await service.list(MOCK_USER_ID);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: MOCK_NOTIFICATION_ID,
        type: NotificationType.EVALUATION_READY,
        title: 'Your scorecard is ready',
        body: 'Your interview was scored 74/100.',
        link: '/interview/abc/results',
        read: false,
        createdAt: FIXED_DATE.toISOString(),
      });
      expect(mockPrismaService.notification.findMany).toHaveBeenCalledWith({
        where: { userId: MOCK_USER_ID },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });
    });

    it('filters to unread when unreadOnly is set', async () => {
      mockPrismaService.notification.findMany.mockResolvedValue([]);

      await service.list(MOCK_USER_ID, { unreadOnly: true });

      expect(mockPrismaService.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: MOCK_USER_ID, readAt: null },
        }),
      );
    });

    it('clamps an over-max limit to 100', async () => {
      mockPrismaService.notification.findMany.mockResolvedValue([]);

      await service.list(MOCK_USER_ID, { limit: 9999 });

      expect(mockPrismaService.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });

    it('clamps a non-positive limit to 1', async () => {
      mockPrismaService.notification.findMany.mockResolvedValue([]);

      await service.list(MOCK_USER_ID, { limit: 0 });

      expect(mockPrismaService.notification.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 1 }),
      );
    });

    it('maps a read row to read: true', async () => {
      mockPrismaService.notification.findMany.mockResolvedValue([
        makeMockNotification({ readAt: FIXED_DATE }),
      ]);

      const result = await service.list(MOCK_USER_ID);

      expect(result[0].read).toBe(true);
    });
  });

  // ── unreadCount ─────────────────────────────────────────────────────────

  describe('unreadCount', () => {
    it('counts unread notifications scoped to the user', async () => {
      mockPrismaService.notification.count.mockResolvedValue(3);

      const result = await service.unreadCount(MOCK_USER_ID);

      expect(result).toEqual({ unread: 3 });
      expect(mockPrismaService.notification.count).toHaveBeenCalledWith({
        where: { userId: MOCK_USER_ID, readAt: null },
      });
    });
  });

  // ── markRead ──────────────────────────────────────────────────────────────

  describe('markRead', () => {
    it('flips an unread notification to read', async () => {
      mockPrismaService.notification.findFirst.mockResolvedValue(
        makeMockNotification(),
      );
      mockPrismaService.notification.update.mockResolvedValue(
        makeMockNotification({ readAt: FIXED_DATE }),
      );

      const result = await service.markRead(MOCK_USER_ID, MOCK_NOTIFICATION_ID);

      expect(result.read).toBe(true);
      expect(mockPrismaService.notification.update).toHaveBeenCalledWith({
        where: { id: MOCK_NOTIFICATION_ID },
        data: { readAt: expect.any(Date) },
      });
    });

    it('is idempotent — already-read rows are returned without an update', async () => {
      mockPrismaService.notification.findFirst.mockResolvedValue(
        makeMockNotification({ readAt: FIXED_DATE }),
      );

      const result = await service.markRead(MOCK_USER_ID, MOCK_NOTIFICATION_ID);

      expect(result.read).toBe(true);
      expect(mockPrismaService.notification.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for a foreign or missing id', async () => {
      mockPrismaService.notification.findFirst.mockResolvedValue(null);

      await expect(
        service.markRead(MOCK_USER_ID, MOCK_NOTIFICATION_ID),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.notification.update).not.toHaveBeenCalled();
    });

    it('scopes the lookup by userId so cross-user reads cannot leak', async () => {
      mockPrismaService.notification.findFirst.mockResolvedValue(null);

      await expect(
        service.markRead(MOCK_USER_ID, MOCK_NOTIFICATION_ID),
      ).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.notification.findFirst).toHaveBeenCalledWith({
        where: { id: MOCK_NOTIFICATION_ID, userId: MOCK_USER_ID },
      });
    });
  });

  // ── markAllRead ─────────────────────────────────────────────────────────

  describe('markAllRead', () => {
    it('marks every unread notification read and returns the count', async () => {
      mockPrismaService.notification.updateMany.mockResolvedValue({ count: 5 });

      const result = await service.markAllRead(MOCK_USER_ID);

      expect(result).toEqual({ updated: 5 });
      expect(mockPrismaService.notification.updateMany).toHaveBeenCalledWith({
        where: { userId: MOCK_USER_ID, readAt: null },
        data: { readAt: expect.any(Date) },
      });
    });
  });
});
