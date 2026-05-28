import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mock, MockProxy } from 'jest-mock-extended';
import { UserRole } from '@prisma/client';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { UserResponseDto } from './dto/user-response.dto';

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

  const req = (sub: string): AuthenticatedRequest =>
    ({ auth: { sub } }) as AuthenticatedRequest;

  beforeEach(async () => {
    service = mock<UsersService>();
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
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
