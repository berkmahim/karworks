import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mock, MockProxy } from 'jest-mock-extended';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { GdprService } from './gdpr.service';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { PrismaService } from '../prisma/prisma.service';
import { UserResponseDto } from './dto/user-response.dto';
import {
  AnonymizeAccountResponseDto,
  DataExportResponseDto,
} from './dto/data-export.dto';

/**
 * Controller-level authorization tests.
 *
 * The service logic is covered in users.service.spec.ts; here we only
 * assert the self-ownership guards that keep one authenticated user from
 * reading or mutating another account's record through the `:id` routes.
 */
describe('UsersController (authorization)', () => {
  let controller: UsersController;
  let service: MockProxy<UsersService>;
  let gdpr: MockProxy<GdprService>;

  const req = (sub: string): AuthenticatedRequest =>
    ({ auth: { sub } }) as AuthenticatedRequest;

  beforeEach(async () => {
    service = mock<UsersService>();
    gdpr = mock<GdprService>();
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: service },
        { provide: GdprService, useValue: gdpr },
        {
          provide: PrismaService,
          useValue: { user: { findUnique: jest.fn() } },
        },
      ],
    }).compile();
    controller = moduleRef.get(UsersController);
  });

  describe('GET /users/:id', () => {
    it('returns the profile when the id matches the caller', async () => {
      const dto = new UserResponseDto();
      service.findOne.mockResolvedValue(dto);

      await expect(
        controller.findOne(req('user_self'), 'user_self'),
      ).resolves.toBe(dto);
      expect(service.findOne).toHaveBeenCalledWith('user_self');
    });

    it('rejects reading another user’s profile', () => {
      expect(() => controller.findOne(req('user_self'), 'user_victim')).toThrow(
        ForbiddenException,
      );
      expect(service.findOne).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /users/:id/role', () => {
    it('updates the role when the id matches the caller', async () => {
      const dto = new UserResponseDto();
      service.updateRole.mockResolvedValue(dto);

      await expect(
        controller.updateRole(req('user_self'), 'user_self', {
          role: UserRole.RECRUITER,
        }),
      ).resolves.toBe(dto);
      expect(service.updateRole).toHaveBeenCalledWith('user_self', {
        role: UserRole.RECRUITER,
      });
    });

    it('rejects changing another user’s role', () => {
      expect(() =>
        controller.updateRole(req('user_self'), 'user_victim', {
          role: UserRole.RECRUITER,
        }),
      ).toThrow(ForbiddenException);
      expect(service.updateRole).not.toHaveBeenCalled();
    });
  });

  describe('GET /users/me/export', () => {
    it('streams the caller’s own export as a JSON attachment', async () => {
      const payload = {
        schemaVersion: 1,
        user: { id: 'user_self' },
      } as unknown as DataExportResponseDto;
      gdpr.exportUserData.mockResolvedValue(payload);

      const res = {
        setHeader: jest.fn(),
        send: jest.fn(),
      } as unknown as Response;

      await controller.exportMyData(req('user_self'), res);

      expect(gdpr.exportUserData).toHaveBeenCalledWith('user_self');
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/json; charset=utf-8',
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="karworks-data-export.json"',
      );
      expect(res.send).toHaveBeenCalledWith(JSON.stringify(payload, null, 2));
    });
  });

  describe('DELETE /users/me', () => {
    it('anonymizes the caller’s own account', async () => {
      const dto: AnonymizeAccountResponseDto = {
        status: 'ANONYMIZED',
        anonymizedAt: '2026-05-29T12:00:00.000Z',
        scrubbed: { interviews: 0 },
      };
      gdpr.anonymizeAccount.mockResolvedValue(dto);

      await expect(controller.deleteMyAccount(req('user_self'))).resolves.toBe(
        dto,
      );
      expect(gdpr.anonymizeAccount).toHaveBeenCalledWith('user_self');
    });
  });

  describe('users/me/onboarding', () => {
    it('reads the caller’s own onboarding state', async () => {
      const state = { completedAt: null, dismissedAt: null };
      service.getOnboarding.mockResolvedValue(state);

      await expect(controller.getOnboarding(req('user_self'))).resolves.toBe(
        state,
      );
      expect(service.getOnboarding).toHaveBeenCalledWith('user_self');
    });

    it('updates the caller’s own onboarding state (self-scoped to the JWT)', async () => {
      const state = {
        completedAt: '2026-06-01T10:00:00.000Z',
        dismissedAt: null,
      };
      service.updateOnboarding.mockResolvedValue(state);

      await expect(
        controller.updateOnboarding(req('user_self'), { completed: true }),
      ).resolves.toBe(state);
      expect(service.updateOnboarding).toHaveBeenCalledWith('user_self', {
        completed: true,
      });
    });
  });

  describe('POST /users/sync', () => {
    it('rejects syncing a record for a different Clerk account', () => {
      expect(() =>
        controller.sync(req('user_self'), {
          id: 'user_victim',
          email: 'v@example.com',
          role: UserRole.RECRUITER,
        }),
      ).toThrow(ForbiddenException);
      expect(service.upsertForOnboarding).not.toHaveBeenCalled();
    });
  });
});
