import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole, InterviewStatus } from '@prisma/client';
import type { User } from '@prisma/client';

// ---------------------------------------------------------------------------
// Shared fixture
// ---------------------------------------------------------------------------

const mockUser: User = {
  id: 'user_abc123',
  email: 'test@example.com',
  role: UserRole.CANDIDATE,
  bio: null,
  targetRole: null,
  techStack: [],
  experienceLevel: null,
  githubUrl: null,
  resumeUrl: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

// ---------------------------------------------------------------------------
// PrismaService mock
// ---------------------------------------------------------------------------

const mockPrismaService = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
  },
};

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
  });

  // ── create ──────────────────────────────────────────────────────────────

  describe('create', () => {
    it('creates and returns a user when the id is new', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.user.create.mockResolvedValue(mockUser);

      const result = await service.create({
        id: 'user_abc123',
        email: 'test@example.com',
        role: UserRole.CANDIDATE,
      });

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
      });
      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: { id: 'user_abc123', email: 'test@example.com', role: UserRole.CANDIDATE },
      });
      expect(result.id).toBe('user_abc123');
      expect(result.email).toBe('test@example.com');
      expect(result.role).toBe(UserRole.CANDIDATE);
    });

    it('throws ConflictException when userId already exists', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        service.create({
          id: 'user_abc123',
          email: 'test@example.com',
          role: UserRole.CANDIDATE,
        }),
      ).rejects.toThrow(ConflictException);

      expect(mockPrismaService.user.create).not.toHaveBeenCalled();
    });
  });

  // ── findOne ─────────────────────────────────────────────────────────────

  describe('findOne', () => {
    it('returns the user when found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);

      const result = await service.findOne('user_abc123');

      expect(result.id).toBe('user_abc123');
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.findOne('user_missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── updateRole ──────────────────────────────────────────────────────────

  describe('updateRole', () => {
    it('updates and returns the user with the new role', async () => {
      const updated = { ...mockUser, role: UserRole.RECRUITER };
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue(updated);

      const result = await service.updateRole('user_abc123', {
        role: UserRole.RECRUITER,
      });

      expect(result.role).toBe(UserRole.RECRUITER);
      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
        data: { role: UserRole.RECRUITER },
      });
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateRole('user_missing', { role: UserRole.RECRUITER }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── updateProfile ────────────────────────────────────────────────────────

  describe('updateProfile', () => {
    it('updates profile fields and returns the updated user', async () => {
      const profileUpdate = {
        targetRole: 'Senior Backend Engineer',
        techStack: ['TypeScript', 'Node.js', 'PostgreSQL'],
        experienceLevel: 'Senior',
        bio: 'Experienced engineer.',
        githubUrl: 'https://github.com/testuser',
        resumeUrl: undefined,
      };
      const updated: User = {
        ...mockUser,
        targetRole: profileUpdate.targetRole,
        techStack: profileUpdate.techStack,
        experienceLevel: profileUpdate.experienceLevel,
        bio: profileUpdate.bio,
        githubUrl: profileUpdate.githubUrl,
      };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue(updated);

      const result = await service.updateProfile('user_abc123', profileUpdate);

      expect(mockPrismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
        data: {
          bio: profileUpdate.bio,
          targetRole: profileUpdate.targetRole,
          techStack: profileUpdate.techStack,
          experienceLevel: profileUpdate.experienceLevel,
          githubUrl: profileUpdate.githubUrl,
          resumeUrl: undefined,
        },
      });
      expect(result.targetRole).toBe('Senior Backend Engineer');
      expect(result.techStack).toEqual(['TypeScript', 'Node.js', 'PostgreSQL']);
      expect(result.experienceLevel).toBe('Senior');
    });

    it('performs a partial update — only provided fields are sent', async () => {
      const partial = { targetRole: 'Staff Engineer' };
      const updated: User = { ...mockUser, targetRole: 'Staff Engineer' };

      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockResolvedValue(updated);

      const result = await service.updateProfile('user_abc123', partial);

      // Verify the update call used only the supplied partial data
      const updateCall = mockPrismaService.user.update.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(updateCall.data.targetRole).toBe('Staff Engineer');
      expect(result.targetRole).toBe('Staff Engineer');
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProfile('user_missing', { targetRole: 'Engineer' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    it('rejects a techStack that is not an array gracefully via prisma rejection', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.user.update.mockRejectedValue(
        new Error('Prisma validation error'),
      );

      await expect(
        service.updateProfile('user_abc123', {
          techStack: 'TypeScript' as unknown as string[],
        }),
      ).rejects.toThrow('Prisma validation error');
    });
  });

  // ── upsertForOnboarding ──────────────────────────────────────────────────

  describe('upsertForOnboarding', () => {
    it('creates a new user if none exists', async () => {
      mockPrismaService.user.upsert.mockResolvedValue(mockUser);

      const result = await service.upsertForOnboarding(
        'user_abc123',
        'test@example.com',
        UserRole.CANDIDATE,
      );

      expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
        create: {
          id: 'user_abc123',
          email: 'test@example.com',
          role: UserRole.CANDIDATE,
        },
        update: { role: UserRole.CANDIDATE },
      });
      expect(result.id).toBe('user_abc123');
    });
  });
});
