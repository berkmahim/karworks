import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { GeminiAnalysisService } from './gemini-analysis.service';
import { CreditsService } from '../credits/credits.service';
import { Prisma, UserRole } from '@prisma/client';
import type { User, Education, Experience, Project } from '@prisma/client';

// ---------------------------------------------------------------------------
// Mock pdf-parse — we don't actually parse real PDFs in unit tests
// ---------------------------------------------------------------------------

const mockGetText = jest.fn();
const mockDestroy = jest.fn();
jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    getText: mockGetText,
    destroy: mockDestroy,
  })),
}));

// ---------------------------------------------------------------------------
// Fixtures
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
  interviewLanguage: 'English',
  interviewType: 'Technical',
  cvText: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const mockEducation: Education = {
  id: 'edu_1',
  userId: 'user_abc123',
  school: 'Kocaeli University',
  degree: "Bachelor's",
  fieldOfStudy: 'Computer Engineering',
  startDate: '2019-09',
  endDate: '2023-06',
  activities: 'ACM Student Chapter',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const mockExperience: Experience = {
  id: 'exp_1',
  userId: 'user_abc123',
  company: 'Acme Corp',
  role: 'Software Engineer',
  startDate: '2023-08',
  endDate: null,
  description: 'Built APIs with .NET 8.',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const mockProject: Project = {
  id: 'proj_1',
  userId: 'user_abc123',
  name: 'Karworks',
  role: 'Full-stack Developer',
  description: 'AI interview platform.',
  url: 'https://github.com/user/karworks',
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const mockUserWithRelations = {
  ...mockUser,
  education: [mockEducation],
  experiences: [mockExperience],
  projects: [mockProject],
};

// ---------------------------------------------------------------------------
// PrismaService mock
// ---------------------------------------------------------------------------

const mockTransaction = jest.fn();

const mockPrismaService = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
  },
  education: {
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  experience: {
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  project: {
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  cvAnalysis: {
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
  },
  $transaction: mockTransaction,
};

// ---------------------------------------------------------------------------
// GeminiAnalysisService mock — the default posture is "not configured" so
// UsersService falls through to the deterministic mock branch. Individual
// tests can flip `isConfigured` + `analyze` to exercise the real-API path.
// ---------------------------------------------------------------------------

const mockGemini = {
  isConfigured: jest.fn().mockReturnValue(false),
  analyze: jest.fn(),
};

const mockCredits = {
  spend: jest.fn().mockResolvedValue(45),
  grant: jest.fn(),
  getBalance: jest.fn(),
  getOrCreateAccount: jest.fn(),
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
        { provide: GeminiAnalysisService, useValue: mockGemini },
        { provide: CreditsService, useValue: mockCredits },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    jest.clearAllMocks();
    mockGemini.isConfigured.mockReturnValue(false);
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

      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          id: 'user_abc123',
          email: 'test@example.com',
          role: UserRole.CANDIDATE,
        },
      });
      expect(result.id).toBe('user_abc123');
      expect(result.interviewLanguage).toBe('English');
      expect(result.education).toEqual([]);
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
    it('returns the user with relational sections when found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(
        mockUserWithRelations,
      );

      const result = await service.findOne('user_abc123');

      expect(result.id).toBe('user_abc123');
      expect(result.education).toHaveLength(1);
      expect(result.education[0].school).toBe('Kocaeli University');
      expect(result.experiences).toHaveLength(1);
      expect(result.experiences[0].company).toBe('Acme Corp');
      expect(result.projects).toHaveLength(1);
      expect(result.projects[0].name).toBe('Karworks');
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.findOne('user_missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── onboarding ────────────────────────────────────────────────────────────

  describe('onboarding', () => {
    it('returns null timestamps when never seen', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ onboarding: null });

      await expect(service.getOnboarding('user_1')).resolves.toEqual({
        completedAt: null,
        dismissedAt: null,
      });
    });

    it('normalizes a stored state into strict timestamps', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        onboarding: { completedAt: '2026-06-01T10:00:00.000Z', extra: 'x' },
      });

      await expect(service.getOnboarding('user_1')).resolves.toEqual({
        completedAt: '2026-06-01T10:00:00.000Z',
        dismissedAt: null,
      });
    });

    it('stamps completedAt without clobbering an existing dismissedAt', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        onboarding: { dismissedAt: '2026-05-01T00:00:00.000Z' },
      });
      mockPrismaService.user.update.mockImplementation(
        (args: { data: { onboarding: unknown } }) =>
          Promise.resolve({ onboarding: args.data.onboarding }),
      );

      const result = await service.updateOnboarding('user_1', {
        completed: true,
      });

      expect(result.dismissedAt).toBe('2026-05-01T00:00:00.000Z');
      expect(typeof result.completedAt).toBe('string');
      expect(result.completedAt).not.toBeNull();
    });

    it('throws NotFoundException when the user is missing', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.getOnboarding('ghost')).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.updateOnboarding('ghost', { dismissed: true }),
      ).rejects.toThrow(NotFoundException);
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
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateRole('user_missing', { role: UserRole.RECRUITER }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── upsertForOnboarding ──────────────────────────────────────────────────

  describe('upsertForOnboarding', () => {
    it('upserts and returns a user', async () => {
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

  // ── Clerk webhook sync ───────────────────────────────────────────────────

  describe('upsertFromClerk', () => {
    it('upserts the user, writing the role on both create and update', async () => {
      mockPrismaService.user.upsert.mockResolvedValue(mockUser);

      await service.upsertFromClerk({
        id: 'user_abc123',
        email: 'test@example.com',
        role: UserRole.RECRUITER,
      });

      expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
        create: {
          id: 'user_abc123',
          email: 'test@example.com',
          role: UserRole.RECRUITER,
        },
        update: { email: 'test@example.com', role: UserRole.RECRUITER },
      });
    });

    it('omits role from the update when the webhook carried no role', async () => {
      // A user.updated event for someone who has not picked a role must
      // not clobber an existing role — only email is touched on update.
      mockPrismaService.user.upsert.mockResolvedValue(mockUser);

      await service.upsertFromClerk({
        id: 'user_abc123',
        email: 'new@example.com',
      });

      expect(mockPrismaService.user.upsert).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
        create: {
          id: 'user_abc123',
          email: 'new@example.com',
          role: UserRole.CANDIDATE,
        },
        update: { email: 'new@example.com' },
      });
    });
  });

  describe('deleteFromClerk', () => {
    it('deletes the platform user row', async () => {
      mockPrismaService.user.delete.mockResolvedValue(mockUser);

      await service.deleteFromClerk('user_abc123');

      expect(mockPrismaService.user.delete).toHaveBeenCalledWith({
        where: { id: 'user_abc123' },
      });
    });

    it('is idempotent — a missing row (P2025) is swallowed', async () => {
      const notFound = new Prisma.PrismaClientKnownRequestError(
        'Record to delete does not exist',
        { code: 'P2025', clientVersion: '5.22.0' },
      );
      mockPrismaService.user.delete.mockRejectedValue(notFound);

      await expect(
        service.deleteFromClerk('user_already_gone'),
      ).resolves.toBeUndefined();
    });

    it('rethrows non-P2025 Prisma errors', async () => {
      mockPrismaService.user.delete.mockRejectedValue(new Error('db down'));

      await expect(service.deleteFromClerk('user_abc123')).rejects.toThrow(
        'db down',
      );
    });
  });

  // ── updateProfile ────────────────────────────────────────────────────────

  describe('updateProfile', () => {
    // Builds a mock $transaction client. Each relational section exposes
    // the four methods the diff-based reconcile uses — findMany (the
    // owned rows it diffs against), update, create, deleteMany. The
    // `existing` arg seeds what findMany returns so a test can exercise
    // the update-vs-create-vs-delete paths.
    const setupTransaction = (
      userResult: unknown,
      existing: {
        education?: { id: string }[];
        experience?: { id: string }[];
        project?: { id: string }[];
      } = {},
    ) => {
      const section = (rows: { id: string }[] = []) => ({
        findMany: jest.fn().mockResolvedValue(rows),
        update: jest.fn(),
        create: jest.fn(),
        deleteMany: jest.fn(),
      });
      const txClient = {
        education: section(existing.education),
        experience: section(existing.experience),
        project: section(existing.project),
        user: { update: jest.fn().mockResolvedValue(userResult) },
      };
      mockTransaction.mockImplementation(
        (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient),
      );
      return txClient;
    };

    it('updates scalar fields and returns the updated user', async () => {
      const updated = {
        ...mockUser,
        targetRole: 'Staff Engineer',
        experienceLevel: 'Senior',
      };
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction({
        ...updated,
        education: [],
        experiences: [],
        projects: [],
      });

      const result = await service.updateProfile('user_abc123', {
        targetRole: 'Staff Engineer',
        experienceLevel: 'Senior',
      });

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user_abc123' },
          data: expect.objectContaining({
            targetRole: 'Staff Engineer',
            experienceLevel: 'Senior',
          }),
        }),
      );
      expect(result.targetRole).toBe('Staff Engineer');
      expect(result.experienceLevel).toBe('Senior');
    });

    it('updates interview preferences (language and type)', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const updatedUser = {
        ...mockUser,
        interviewLanguage: 'Turkish',
        interviewType: 'Behavioral',
      };
      const tx = setupTransaction({
        ...updatedUser,
        education: [],
        experiences: [],
        projects: [],
      });

      const result = await service.updateProfile('user_abc123', {
        interviewLanguage: 'Turkish',
        interviewType: 'Behavioral',
      });

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            interviewLanguage: 'Turkish',
            interviewType: 'Behavioral',
          }),
        }),
      );
      expect(result.interviewLanguage).toBe('Turkish');
      expect(result.interviewType).toBe('Behavioral');
    });

    it('creates entries with no id and deletes prior rows the client dropped', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        {
          ...mockUser,
          education: [mockEducation],
          experiences: [],
          projects: [],
        },
        { education: [{ id: 'edu_old' }] },
      );

      await service.updateProfile('user_abc123', {
        education: [
          {
            school: 'Kocaeli University',
            degree: "Bachelor's",
            fieldOfStudy: 'Computer Engineering',
            startDate: '2019-09',
            endDate: '2023-06',
            activities: 'ACM Student Chapter',
          },
        ],
      });

      // No id on the incoming entry → CREATE, never update.
      expect(tx.education.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          school: 'Kocaeli University',
          userId: 'user_abc123',
        }),
      });
      expect(tx.education.update).not.toHaveBeenCalled();
      // The pre-existing row the client no longer sends → DELETE.
      expect(tx.education.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['edu_old'] }, userId: 'user_abc123' },
      });
    });

    it('updates an owned entry in place, preserving its row id', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        {
          ...mockUser,
          education: [mockEducation],
          experiences: [],
          projects: [],
        },
        { education: [{ id: 'edu_1' }] },
      );

      await service.updateProfile('user_abc123', {
        education: [{ id: 'edu_1', school: 'Kocaeli University (renamed)' }],
      });

      // id is recognised as owned → UPDATE in place; nothing created or
      // deleted, so the row id survives the save.
      expect(tx.education.update).toHaveBeenCalledWith({
        where: { id: 'edu_1' },
        data: expect.objectContaining({
          school: 'Kocaeli University (renamed)',
        }),
      });
      expect(tx.education.create).not.toHaveBeenCalled();
      expect(tx.education.deleteMany).not.toHaveBeenCalled();
    });

    it('treats an unknown / non-owned id as a new row — never updates it', async () => {
      // A forged id the user does not own must not mutate another user's
      // row; it falls through to CREATE.
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        { ...mockUser, education: [], experiences: [], projects: [] },
        { education: [] },
      );

      await service.updateProfile('user_abc123', {
        education: [{ id: 'edu_belongs_to_someone_else', school: 'Foo' }],
      });

      expect(tx.education.update).not.toHaveBeenCalled();
      expect(tx.education.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ school: 'Foo', userId: 'user_abc123' }),
      });
    });

    it('clears a section when an empty array is provided', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        { ...mockUser, education: [], experiences: [], projects: [] },
        { education: [{ id: 'edu_old' }] },
      );

      await service.updateProfile('user_abc123', { education: [] });

      expect(tx.education.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: ['edu_old'] }, userId: 'user_abc123' },
      });
      expect(tx.education.create).not.toHaveBeenCalled();
      expect(tx.education.update).not.toHaveBeenCalled();
    });

    it('does NOT touch a section when its key is absent from the DTO', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        { ...mockUser, education: [], experiences: [], projects: [] },
        { education: [{ id: 'edu_old' }] },
      );

      await service.updateProfile('user_abc123', { targetRole: 'Engineer' });

      expect(tx.education.findMany).not.toHaveBeenCalled();
      expect(tx.education.deleteMany).not.toHaveBeenCalled();
      expect(tx.education.create).not.toHaveBeenCalled();
      expect(tx.education.update).not.toHaveBeenCalled();
    });

    it('reconciles the experiences section by id', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        {
          ...mockUser,
          education: [],
          experiences: [mockExperience],
          projects: [],
        },
        { experience: [] },
      );

      await service.updateProfile('user_abc123', {
        experiences: [
          {
            company: 'Acme Corp',
            role: 'Software Engineer',
            startDate: '2023-08',
          },
        ],
      });

      expect(tx.experience.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          company: 'Acme Corp',
          userId: 'user_abc123',
        }),
      });
    });

    it('reconciles the projects section by id', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      const tx = setupTransaction(
        {
          ...mockUser,
          education: [],
          experiences: [],
          projects: [mockProject],
        },
        { project: [] },
      );

      await service.updateProfile('user_abc123', {
        projects: [
          {
            name: 'Karworks',
            role: 'Full-stack Developer',
            url: 'https://github.com/user/karworks',
          },
        ],
      });

      expect(tx.project.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Karworks',
          userId: 'user_abc123',
        }),
      });
    });

    it('maps relational sections correctly in the response', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      setupTransaction({
        ...mockUser,
        education: [mockEducation],
        experiences: [mockExperience],
        projects: [mockProject],
      });

      const result = await service.updateProfile('user_abc123', {
        education: [{ school: 'Kocaeli University' }],
        experiences: [{ company: 'Acme Corp', role: 'Software Engineer' }],
        projects: [{ name: 'Karworks' }],
      });

      expect(result.education[0].school).toBe('Kocaeli University');
      expect(result.experiences[0].company).toBe('Acme Corp');
      expect(result.projects[0].name).toBe('Karworks');
    });

    it('throws NotFoundException when user does not exist', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProfile('user_missing', { targetRole: 'Engineer' }),
      ).rejects.toThrow(NotFoundException);

      expect(mockTransaction).not.toHaveBeenCalled();
    });

    it('propagates Prisma transaction errors', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockTransaction.mockRejectedValue(new Error('Transaction failed'));

      await expect(
        service.updateProfile('user_abc123', { targetRole: 'Engineer' }),
      ).rejects.toThrow('Transaction failed');
    });
  });

  // ── uploadResume ─────────────────────────────────────────────────────────

  describe('uploadResume', () => {
    const FAKE_PDF_BUFFER = Buffer.from('%PDF-1.4 fake pdf bytes');

    beforeEach(() => {
      mockGetText.mockReset();
      mockDestroy.mockReset();
      mockDestroy.mockResolvedValue(undefined);
      // Default: the User row already exists so ensureUserExists is a no-op.
      // Individual tests can override to exercise the auto-provision path.
      mockPrismaService.user.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.cvAnalysis.create.mockResolvedValue({
        id: 'ana_1',
        userId: 'user_abc123',
        overallScore: 72,
        strengths: ['s1'],
        weaknesses: ['w1'],
        growthAreas: ['g1'],
        projectFeedback: 'pf',
        marketFit: 'mf',
        createdAt: new Date('2026-04-23T00:00:00Z'),
      });
    });

    it('parses the PDF and persists the extracted text to cvText', async () => {
      mockGetText.mockResolvedValue({ text: '  Extracted resume body  ' });
      const updatedUser = {
        ...mockUser,
        cvText: 'Extracted resume body',
        education: [],
        experiences: [],
        projects: [],
      };
      mockPrismaService.user.update.mockResolvedValue(updatedUser);

      const result = await service.uploadResume('user_abc123', FAKE_PDF_BUFFER);

      expect(mockPrismaService.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user_abc123' },
          data: { cvText: 'Extracted resume body' },
        }),
      );
      expect(result.hasResume).toBe(true);
      expect(mockDestroy).toHaveBeenCalled();
    });

    it('throws BadRequestException when the PDF contains no readable text', async () => {
      mockGetText.mockResolvedValue({ text: '   ' });

      await expect(
        service.uploadResume('user_abc123', FAKE_PDF_BUFFER),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.user.update).not.toHaveBeenCalled();
    });

    it('throws BadRequestException on parse failure', async () => {
      mockGetText.mockRejectedValue(new Error('Corrupt PDF'));

      await expect(
        service.uploadResume('user_abc123', FAKE_PDF_BUFFER),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when the buffer is empty', async () => {
      await expect(
        service.uploadResume('user_abc123', Buffer.alloc(0)),
      ).rejects.toThrow(BadRequestException);
      expect(mockGetText).not.toHaveBeenCalled();
    });

    it('also runs the CV analysis pipeline and creates a CvAnalysis row', async () => {
      mockGetText.mockResolvedValue({
        text: 'Senior engineer building distributed systems',
      });
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        cvText: 'Senior engineer building distributed systems',
        education: [],
        experiences: [],
        projects: [],
      });

      await service.uploadResume('user_abc123', FAKE_PDF_BUFFER);

      expect(mockPrismaService.cvAnalysis.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_abc123',
            overallScore: expect.any(Number),
            strengths: expect.any(Array),
            weaknesses: expect.any(Array),
          }),
        }),
      );
    });

    it('does NOT fail the upload if CV analysis throws', async () => {
      mockGetText.mockResolvedValue({ text: 'Valid CV text' });
      mockPrismaService.user.update.mockResolvedValue({
        ...mockUser,
        cvText: 'Valid CV text',
        education: [],
        experiences: [],
        projects: [],
      });
      mockPrismaService.cvAnalysis.create.mockRejectedValueOnce(
        new Error('boom'),
      );

      await expect(
        service.uploadResume('user_abc123', FAKE_PDF_BUFFER),
      ).resolves.toBeDefined();
    });

    it('throws NotFoundException when Prisma reports the user does not exist', async () => {
      mockGetText.mockResolvedValue({ text: 'Some CV text' });
      const prismaError = Object.assign(
        new Error('Record to update not found'),
        {
          code: 'P2025',
        },
      );
      // Simulate PrismaClientKnownRequestError shape
      Object.setPrototypeOf(
        prismaError,
        jest.requireActual('@prisma/client').Prisma
          .PrismaClientKnownRequestError.prototype,
      );
      mockPrismaService.user.update.mockRejectedValue(prismaError);

      await expect(
        service.uploadResume('user_missing', FAKE_PDF_BUFFER),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── analyzeCvWithAi ──────────────────────────────────────────────────────

  describe('analyzeCvWithAi', () => {
    const storedRow = {
      id: 'ana_1',
      userId: 'user_abc123',
      overallScore: 80,
      strengths: ['s1'],
      weaknesses: ['w1'],
      growthAreas: ['g1'],
      projectFeedback: 'pf',
      marketFit: 'mf',
      createdAt: new Date('2026-04-23T00:00:00Z'),
    };

    it('produces a mock analysis shaped like the CvAnalysis schema and creates a new row', async () => {
      mockPrismaService.cvAnalysis.create.mockResolvedValue(storedRow);

      const result = await service.analyzeCvWithAi(
        'Candidate with strong full-stack background',
        'user_abc123',
      );

      expect(mockPrismaService.cvAnalysis.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user_abc123',
            overallScore: expect.any(Number),
            strengths: expect.any(Array),
            weaknesses: expect.any(Array),
            growthAreas: expect.any(Array),
            projectFeedback: expect.any(String),
            marketFit: expect.any(String),
          }),
        }),
      );
      expect(result.overallScore).toBe(80);
      expect(result.strengths).toEqual(['s1']);
    });

    it('mock path writes all extended fields into the create payload', async () => {
      // Capture whatever the service passes to Prisma's create so we can
      // assert the mock fallback covers the full extended schema — this is
      // what guarantees the UI exercises every card without a Gemini key.
      mockPrismaService.cvAnalysis.create.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            id: 'ana_ext',
            userId: 'user_abc123',
            createdAt: new Date('2026-04-23T00:00:00Z'),
            ...data,
          }),
      );

      await service.analyzeCvWithAi('some CV text', 'user_abc123');

      const call = mockPrismaService.cvAnalysis.create.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(call.data.atsScore).toEqual(expect.any(Number));
      expect(Array.isArray(call.data.atsMissingKeywords)).toBe(true);
      expect(Array.isArray(call.data.redFlags)).toBe(true);
      expect(Array.isArray(call.data.starStories)).toBe(true);
      expect(Array.isArray(call.data.portfolioIdeas)).toBe(true);
      expect(call.data.linkedinOptimization).toEqual(
        expect.objectContaining({
          headline: expect.any(String),
          aboutSection: expect.any(String),
          experienceBullets: expect.any(Array),
        }),
      );
    });

    it('surfaces persisted extended fields through the DTO', async () => {
      const extendedRow = {
        ...storedRow,
        atsScore: 64,
        atsMissingKeywords: ['Kafka', 'SLOs'],
        redFlags: [{ flag: 'Gap', severity: 'medium', defense: 'Upskilled.' }],
        starStories: [
          {
            project: 'Rebuild',
            situation: 's',
            task: 't',
            action: 'a',
            result: 'r',
          },
        ],
        portfolioIdeas: [
          {
            title: 'Webhook console',
            description: 'Ingest + replay',
            difficulty: 'medium',
            skillsPracticed: ['Postgres'],
            whyItHelps: 'Covers system-design weakness',
          },
        ],
        linkedinOptimization: {
          headline: 'Engineer who cuts runtime',
          aboutSection: 'Bio.',
          experienceBullets: ['Cut 4h → 18m.'],
        },
      };
      mockPrismaService.cvAnalysis.create.mockResolvedValue(extendedRow);

      const result = await service.analyzeCvWithAi('cv', 'user_abc123');

      expect(result.atsScore).toBe(64);
      expect(result.atsMissingKeywords).toEqual(['Kafka', 'SLOs']);
      expect(result.redFlags).toHaveLength(1);
      expect(result.redFlags?.[0].severity).toBe('medium');
      expect(result.starStories?.[0].project).toBe('Rebuild');
      expect(result.portfolioIdeas?.[0].skillsPracticed).toEqual(['Postgres']);
      expect(result.linkedinOptimization?.experienceBullets).toEqual([
        'Cut 4h → 18m.',
      ]);
    });

    it('returns undefined for legacy rows that predate the extended fields', async () => {
      // Row shape mirrors what Prisma returns for an old row that was created
      // before the migration — the new columns come back as null.
      mockPrismaService.cvAnalysis.create.mockResolvedValue({
        ...storedRow,
        atsScore: null,
        atsMissingKeywords: [],
        redFlags: null,
        starStories: null,
        portfolioIdeas: null,
        linkedinOptimization: null,
      });

      const result = await service.analyzeCvWithAi('cv', 'user_abc123');

      expect(result.atsScore).toBeUndefined();
      expect(result.atsMissingKeywords).toBeUndefined();
      expect(result.redFlags).toBeUndefined();
      expect(result.starStories).toBeUndefined();
      expect(result.portfolioIdeas).toBeUndefined();
      expect(result.linkedinOptimization).toBeUndefined();
    });

    it('propagates persistence errors so callers can decide how to react', async () => {
      mockPrismaService.cvAnalysis.create.mockRejectedValue(
        new Error('db down'),
      );

      await expect(
        service.analyzeCvWithAi('any text', 'user_abc123'),
      ).rejects.toThrow('db down');
    });

    it('delegates to Gemini when the provider is configured, passing profile context', async () => {
      mockGemini.isConfigured.mockReturnValue(true);
      mockGemini.analyze.mockResolvedValue({
        overallScore: 88,
        strengths: ['Gemini strength'],
        weaknesses: ['Gemini weakness'],
        growthAreas: ['Gemini growth'],
        projectFeedback: 'Gemini PF',
        marketFit: 'Gemini MF',
      });
      mockPrismaService.user.findUnique.mockResolvedValue({
        targetRole: 'Staff Engineer',
        experienceLevel: 'Senior',
        techStack: ['TypeScript', 'Go'],
      });
      mockPrismaService.cvAnalysis.create.mockResolvedValue({
        ...storedRow,
        overallScore: 88,
      });

      const result = await service.analyzeCvWithAi(
        'real CV text',
        'user_abc123',
      );

      expect(mockGemini.analyze).toHaveBeenCalledWith(
        'real CV text',
        expect.objectContaining({
          targetRole: 'Staff Engineer',
          experienceLevel: 'Senior',
          techStack: ['TypeScript', 'Go'],
        }),
      );
      expect(result.overallScore).toBe(88);
    });

    it('falls back to the mock when Gemini throws', async () => {
      mockGemini.isConfigured.mockReturnValue(true);
      mockGemini.analyze.mockRejectedValue(new Error('Gemini 503'));
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.cvAnalysis.create.mockResolvedValue(storedRow);

      const result = await service.analyzeCvWithAi('cv text', 'user_abc123');

      expect(mockGemini.analyze).toHaveBeenCalled();
      expect(mockPrismaService.cvAnalysis.create).toHaveBeenCalled();
      expect(result.overallScore).toBe(80);
    });
  });

  // ── analyzeCvWithAi: concurrency dedup + timeout (review follow-ups) ──────

  describe('analyzeCvWithAi — concurrency dedup & timeout', () => {
    // Minimal CvAnalysis row the create() mock resolves to. toCvAnalysisDto
    // builds the response DTO from THIS row, not from the Gemini payload.
    const storedRow = {
      id: 'ana_dedup',
      userId: 'user_abc123',
      overallScore: 80,
      strengths: ['s'],
      weaknesses: ['w'],
      growthAreas: ['g'],
      projectFeedback: 'pf',
      marketFit: 'mf',
      createdAt: new Date('2026-05-16T00:00:00Z'),
    };

    // A well-formed Gemini analysis payload with a caller-chosen score.
    const geminiResult = (overallScore: number) => ({
      overallScore,
      strengths: ['s'],
      weaknesses: ['w'],
      growthAreas: ['g'],
      projectFeedback: 'pf',
      marketFit: 'mf',
    });

    // Flush the microtask queue so an in-flight analyzeCvWithAi call has
    // run far enough to register its dedup entry and reach the (mocked)
    // Gemini call. setImmediate fires after all pending microtasks drain.
    const flushMicrotasks = () =>
      new Promise((resolve) => setImmediate(resolve));

    afterEach(() => {
      jest.useRealTimers();
    });

    it('dedupes two concurrent analyses of the SAME CV into one Gemini call', async () => {
      mockGemini.isConfigured.mockReturnValue(true);
      let resolveAnalyze!: (v: unknown) => void;
      mockGemini.analyze.mockReturnValue(
        new Promise<unknown>((resolve) => {
          resolveAnalyze = resolve;
        }),
      );
      mockPrismaService.cvAnalysis.create.mockResolvedValue(storedRow);

      const p1 = service.analyzeCvWithAi('identical cv text', 'user_abc123');
      // Let call 1 register its in-flight entry before call 2 arrives.
      await flushMicrotasks();
      const p2 = service.analyzeCvWithAi('identical cv text', 'user_abc123');

      resolveAnalyze(geminiResult(88));
      const [r1, r2] = await Promise.all([p1, p2]);

      // Call 2 attached to call 1's in-flight promise: one Gemini call,
      // one persisted row, identical results.
      expect(mockGemini.analyze).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.cvAnalysis.create).toHaveBeenCalledTimes(1);
      expect(r1.overallScore).toBe(r2.overallScore);
    });

    it('does NOT share a promise between concurrent analyses of DIFFERENT CVs', async () => {
      // The wrong-CV bug: a candidate uploads the wrong CV, then
      // immediately the correct one before the first call returns. The
      // second call MUST NOT attach to the first CV's in-flight promise.
      mockGemini.isConfigured.mockReturnValue(true);
      const resolvers: Array<(v: unknown) => void> = [];
      mockGemini.analyze.mockImplementation(
        () =>
          new Promise<unknown>((resolve) => {
            resolvers.push(resolve);
          }),
      );
      mockPrismaService.cvAnalysis.create.mockImplementation(
        ({ data }: { data: { overallScore: number } }) =>
          Promise.resolve({
            ...storedRow,
            overallScore: data.overallScore,
          }),
      );

      const pWrong = service.analyzeCvWithAi('the WRONG cv', 'user_abc123');
      await flushMicrotasks();
      const pRight = service.analyzeCvWithAi('the correct cv', 'user_abc123');
      await flushMicrotasks();

      // Two distinct Gemini calls — the second did not piggyback on the
      // first. Under the old userId-only dedup key this would be 1.
      expect(mockGemini.analyze).toHaveBeenCalledTimes(2);
      expect(resolvers).toHaveLength(2);

      resolvers[0](geminiResult(11));
      resolvers[1](geminiResult(99));
      const [wrong, right] = await Promise.all([pWrong, pRight]);

      // Each upload got the analysis of ITS OWN CV — not the other's.
      expect(wrong.overallScore).toBe(11);
      expect(right.overallScore).toBe(99);
    });

    it('rejects and frees the dedup slot when an analysis times out', async () => {
      jest.useFakeTimers({ doNotFake: ['setImmediate'] });
      mockGemini.isConfigured.mockReturnValue(true);
      // First analysis hangs forever — simulates a Gemini call that
      // never resolves (half-open socket, a gateway that never replies).
      mockGemini.analyze.mockReturnValueOnce(new Promise(() => {}));
      mockPrismaService.cvAnalysis.create.mockResolvedValue(storedRow);

      const hung = service.analyzeCvWithAi('cv text', 'user_abc123');
      // Pre-attach so the eventual rejection is never "unhandled".
      hung.catch(() => undefined);
      // Let the call register its dedup entry + schedule the timeout.
      await flushMicrotasks();

      // Advance past CV_ANALYSIS_TIMEOUT_MS (60s).
      jest.advanceTimersByTime(60_000);
      await expect(hung).rejects.toThrow(/timed out/);

      // The dedup entry must be gone: a fresh upload of the SAME CV now
      // runs a new analysis instead of re-attaching to the dead promise.
      jest.useRealTimers();
      mockGemini.analyze.mockResolvedValueOnce(geminiResult(77));
      const retry = await service.analyzeCvWithAi('cv text', 'user_abc123');

      expect(retry).toBeDefined();
      expect(mockGemini.analyze).toHaveBeenCalledTimes(2);
    });
  });

  // ── findCvAnalysis ───────────────────────────────────────────────────────

  describe('findCvAnalysis', () => {
    it('returns the MOST RECENT analysis when found', async () => {
      const row = {
        id: 'ana_1',
        userId: 'user_abc123',
        overallScore: 70,
        strengths: ['a'],
        weaknesses: ['b'],
        growthAreas: ['c'],
        projectFeedback: 'pf',
        marketFit: 'mf',
        createdAt: new Date('2026-04-23T00:00:00Z'),
      };
      mockPrismaService.cvAnalysis.findFirst.mockResolvedValue(row);

      const result = await service.findCvAnalysis('user_abc123');
      expect(mockPrismaService.cvAnalysis.findFirst).toHaveBeenCalledWith({
        where: { userId: 'user_abc123' },
        orderBy: { createdAt: 'desc' },
      });
      expect(result?.overallScore).toBe(70);
      expect(result?.strengths).toEqual(['a']);
    });

    it('returns null when no analysis exists yet', async () => {
      mockPrismaService.cvAnalysis.findFirst.mockResolvedValue(null);
      const result = await service.findCvAnalysis('user_missing');
      expect(result).toBeNull();
    });
  });

  // ── listCvAnalyses ───────────────────────────────────────────────────────

  describe('listCvAnalyses', () => {
    it('returns every analysis newest first', async () => {
      const rows = [
        {
          id: 'ana_2',
          userId: 'user_abc123',
          overallScore: 80,
          strengths: ['a'],
          weaknesses: ['b'],
          growthAreas: ['c'],
          projectFeedback: 'pf2',
          marketFit: 'mf2',
          createdAt: new Date('2026-04-23T12:00:00Z'),
        },
        {
          id: 'ana_1',
          userId: 'user_abc123',
          overallScore: 60,
          strengths: ['a0'],
          weaknesses: ['b0'],
          growthAreas: ['c0'],
          projectFeedback: 'pf1',
          marketFit: 'mf1',
          createdAt: new Date('2026-04-20T12:00:00Z'),
        },
      ];
      mockPrismaService.cvAnalysis.findMany.mockResolvedValue(rows);

      const result = await service.listCvAnalyses('user_abc123');

      expect(mockPrismaService.cvAnalysis.findMany).toHaveBeenCalledWith({
        where: { userId: 'user_abc123' },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('ana_2');
      expect(result[0].overallScore).toBe(80);
      expect(result[1].id).toBe('ana_1');
    });

    it('returns an empty array when the user has no analyses yet', async () => {
      mockPrismaService.cvAnalysis.findMany.mockResolvedValue([]);
      const result = await service.listCvAnalyses('user_missing');
      expect(result).toEqual([]);
    });
  });

  // ── findCvAnalysisById ──────────────────────────────────────────────────

  describe('findCvAnalysisById', () => {
    const row = {
      id: 'ana_1',
      userId: 'user_abc123',
      overallScore: 70,
      strengths: ['a'],
      weaknesses: ['b'],
      growthAreas: ['c'],
      projectFeedback: 'pf',
      marketFit: 'mf',
      createdAt: new Date('2026-04-23T00:00:00Z'),
    };

    it('returns the analysis when it belongs to the user', async () => {
      mockPrismaService.cvAnalysis.findFirst.mockResolvedValue(row);

      const result = await service.findCvAnalysisById('user_abc123', 'ana_1');

      expect(mockPrismaService.cvAnalysis.findFirst).toHaveBeenCalledWith({
        where: { id: 'ana_1', userId: 'user_abc123' },
      });
      expect(result.id).toBe('ana_1');
      expect(result.overallScore).toBe(70);
    });

    it('throws NotFoundException when no row matches the id', async () => {
      mockPrismaService.cvAnalysis.findFirst.mockResolvedValue(null);

      await expect(
        service.findCvAnalysisById('user_abc123', 'ana_missing'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException when the id exists but belongs to another user', async () => {
      // Prisma returns null because the composite (id, userId) predicate does
      // not match — we assert the service surfaces that as 404, not 403, so
      // existence cannot be probed across accounts.
      mockPrismaService.cvAnalysis.findFirst.mockResolvedValue(null);

      await expect(
        service.findCvAnalysisById('user_other', 'ana_1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── regenerateCvAnalysis ─────────────────────────────────────────────────

  describe('regenerateCvAnalysis', () => {
    it('throws BadRequestException when no cvText is on file', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ cvText: null });

      await expect(service.regenerateCvAnalysis('user_abc123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('runs the analysis pipeline against the stored cvText', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        cvText: 'stored cv text',
      });
      mockPrismaService.cvAnalysis.create.mockResolvedValue({
        id: 'ana_1',
        userId: 'user_abc123',
        overallScore: 75,
        strengths: ['x'],
        weaknesses: ['y'],
        growthAreas: ['z'],
        projectFeedback: 'pf',
        marketFit: 'mf',
        createdAt: new Date('2026-04-23T00:00:00Z'),
      });

      const result = await service.regenerateCvAnalysis('user_abc123');
      expect(result.overallScore).toBe(75);
      expect(mockPrismaService.cvAnalysis.create).toHaveBeenCalled();
    });
  });
});
