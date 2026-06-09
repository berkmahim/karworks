import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { createClerkClient, type ClerkClient } from '@clerk/backend';
import { PDFParse } from 'pdf-parse';
import { PrismaService } from '../prisma/prisma.service';
import { redactPii } from '../common/redaction/pii-redactor';
import { retryOnUniqueConflict } from '../common/prisma/retry-on-unique-conflict';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { OnboardingStateDto, UpdateOnboardingDto } from './dto/onboarding.dto';
import {
  CvAnalysisResponseDto,
  LinkedInOptimizationDto,
  PortfolioIdeaDto,
  RedFlagDto,
  StarStoryDto,
} from './dto/cv-analysis-response.dto';
import {
  GeminiAnalysisService,
  type CandidateContext,
  type LinkedInOptimization,
  type PortfolioIdea,
  type RedFlag,
  type StarStory,
  type StructuredCvAnalysis,
} from './gemini-analysis.service';
import {
  User,
  UserRole,
  Education,
  Experience,
  Project,
  CvAnalysis,
  CreditTxnReason,
} from '@prisma/client';
import { CreditsService } from '../credits/credits.service';
import { CREDIT_COSTS } from '../credits/credit-costs';

// ── Type alias for Prisma user with optional relations loaded ─────────────────
type UserWithRelations = User & {
  education?: Education[];
  experiences?: Experience[];
  projects?: Project[];
};

// ── Prisma include spec reused in queries that return the full profile ────────
const PROFILE_INCLUDE = {
  education: { orderBy: { createdAt: Prisma.SortOrder.asc } },
  experiences: { orderBy: { createdAt: Prisma.SortOrder.asc } },
  projects: { orderBy: { createdAt: Prisma.SortOrder.asc } },
} as const;

/**
 * UsersService handles all business logic for user lifecycle management.
 * It is the single point of truth for reads/writes to the User table.
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  private readonly clerk: ClerkClient = createClerkClient({
    secretKey: process.env.CLERK_SECRET_KEY,
  });

  /**
   * In-process dedup map for concurrent CV-analysis calls.
   *
   * Keyed by `userId` + a content hash of the CV text (see
   * `cvAnalysisCacheKey`) — NOT userId alone. If two DIFFERENT CVs
   * are uploaded back-to-back, each gets its own in-flight promise;
   * only genuinely-identical re-uploads share one. The value is the
   * in-flight Gemini promise; the 2nd..nth caller for the same key
   * attaches to it instead of kicking off a duplicate Gemini call
   * (which would burn cost + produce a redundant CvAnalysis row).
   *
   * Every entry is bounded by `CV_ANALYSIS_TIMEOUT_MS` via
   * `withTimeout`, so a Gemini call that hangs forever cannot leave a
   * stale entry behind and lock the user out on this pod.
   *
   * In-process map vs Redis: this works for single-instance deploys,
   * which is what we run today. Multi-instance would need a Redis-
   * backed lock or a job queue — flagged as a Phase D follow-up if /
   * when we scale horizontally.
   */
  private inFlightCvAnalyses = new Map<
    string,
    Promise<CvAnalysisResponseDto>
  >();

  /**
   * Minimum gap between two paid Gemini CV-analysis calls for the same
   * user. A re-upload within this window returns the existing latest
   * analysis instead of running Gemini again. 15s is short enough that
   * a candidate doing a "fix typo + re-upload" workflow doesn't notice;
   * long enough that a panicked double-click can't spawn duplicates.
   */
  private static readonly CV_ANALYSIS_DEBOUNCE_MS = 15_000;

  /**
   * Hard ceiling on a single in-flight CV analysis. If `doAnalyzeCv`
   * has not settled within this window the dedup promise rejects and
   * its entry is removed from `inFlightCvAnalyses`. Without this
   * bound, a Gemini call that never resolves (half-open socket, a
   * gateway that hangs) would leave the map entry in place forever,
   * permanently locking that user out of CV analysis on this pod
   * until a process restart.
   */
  private static readonly CV_ANALYSIS_TIMEOUT_MS = 60_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiAnalysisService,
    private readonly credits: CreditsService,
  ) {}

  /**
   * Creates a new user record after successful Clerk authentication.
   * Throws ConflictException if the Clerk userId already exists.
   */
  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    try {
      const existing = await this.prisma.user.findUnique({
        where: { id: dto.id },
      });
      if (existing) {
        throw new ConflictException(`User with id ${dto.id} already exists`);
      }

      const user: User = await this.prisma.user.create({
        data: {
          id: dto.id,
          email: dto.email,
          role: dto.role,
        },
      });

      return this.toResponseDto(user);
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      // P2002 = unique constraint (e.g. email collision with a different Clerk ID)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `User with this email or id already exists`,
        );
      }
      this.logger.error('Failed to create user', error);
      throw error;
    }
  }

  /**
   * Finds a single user by their Clerk userId, including all relational
   * profile sections (education, experiences, projects).
   * Throws NotFoundException if no record exists.
   */
  async findOne(id: string): Promise<UserResponseDto> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id },
        include: PROFILE_INCLUDE,
      });
      if (!user) {
        throw new NotFoundException(`User with id ${id} not found`);
      }
      return this.toResponseDto(user);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to find user ${id}`, error);
      throw error;
    }
  }

  /**
   * Read the caller's first-run onboarding tour state. Null timestamps mean
   * the tour has never been seen, so the frontend auto-runs it.
   */
  async getOnboarding(userId: string): Promise<OnboardingStateDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { onboarding: true },
    });
    if (!user) {
      throw new NotFoundException(`User with id ${userId} not found`);
    }
    return this.normalizeOnboarding(user.onboarding);
  }

  /**
   * Stamp the onboarding tour as completed and/or dismissed (now). Omitted
   * flags leave their existing timestamp untouched.
   */
  async updateOnboarding(
    userId: string,
    dto: UpdateOnboardingDto,
  ): Promise<OnboardingStateDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { onboarding: true },
    });
    if (!user) {
      throw new NotFoundException(`User with id ${userId} not found`);
    }
    const current = this.normalizeOnboarding(user.onboarding);
    const now = new Date().toISOString();
    const next: OnboardingStateDto = {
      completedAt: dto.completed ? now : current.completedAt,
      dismissedAt: dto.dismissed ? now : current.dismissedAt,
    };
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { onboarding: next as unknown as Prisma.InputJsonValue },
      select: { onboarding: true },
    });
    return this.normalizeOnboarding(updated.onboarding);
  }

  /** Coerce the stored JSON (or null) into a strict OnboardingStateDto. */
  private normalizeOnboarding(
    value: Prisma.JsonValue | null,
  ): OnboardingStateDto {
    const record =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
    return {
      completedAt:
        typeof record.completedAt === 'string' ? record.completedAt : null,
      dismissedAt:
        typeof record.dismissedAt === 'string' ? record.dismissedAt : null,
    };
  }

  /**
   * Upserts a user record during onboarding — creates if missing, updates role
   * if the record already exists. Called by the onboarding Server Action after
   * Clerk metadata has been written.
   */
  async upsertForOnboarding(
    id: string,
    email: string,
    role: UserRole,
  ): Promise<UserResponseDto> {
    try {
      const user = await retryOnUniqueConflict(() =>
        this.prisma.user.upsert({
          where: { id },
          create: { id, email, role },
          update: { role },
        }),
      );
      return this.toResponseDto(user);
    } catch (error) {
      this.logger.error(`Failed to upsert user ${id} for onboarding`, error);
      throw error;
    }
  }

  /**
   * Apply a Clerk `user.created` / `user.updated` webhook by upserting
   * the platform user row so it mirrors Clerk. This is the PRIMARY way
   * the DB stays in sync with Clerk auth; `ensureUserExists` remains
   * only as a request-time fallback for the brief window before a
   * webhook lands.
   *
   * `role` is written on update ONLY when the webhook actually carried
   * one (Clerk `publicMetadata.role`), so a `user.updated` event for a
   * user who has not picked a role yet never clobbers an existing role.
   */
  async upsertFromClerk(input: {
    id: string;
    email: string;
    role?: UserRole;
  }): Promise<void> {
    await retryOnUniqueConflict(() =>
      this.prisma.user.upsert({
        where: { id: input.id },
        create: {
          id: input.id,
          email: input.email,
          role: input.role ?? UserRole.CANDIDATE,
        },
        update: {
          email: input.email,
          ...(input.role ? { role: input.role } : {}),
        },
      }),
    );
    this.logger.log(`Synced user ${input.id} from a Clerk webhook`);
  }

  /**
   * Apply a Clerk `user.deleted` webhook by removing the platform user
   * row. FK cascades drop the user's interviews, evaluations, etc. A
   * missing row is a no-op so the webhook stays idempotent under
   * Clerk's at-least-once delivery.
   */
  async deleteFromClerk(clerkUserId: string): Promise<void> {
    try {
      await this.prisma.user.delete({ where: { id: clerkUserId } });
      this.logger.log(`Deleted user ${clerkUserId} from a Clerk webhook`);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return; // already gone — idempotent
      }
      throw error;
    }
  }

  /**
   * Updates only the role of an existing user.
   * Throws NotFoundException if no record exists.
   */
  async updateRole(
    id: string,
    dto: UpdateUserRoleDto,
  ): Promise<UserResponseDto> {
    try {
      const existing = await this.prisma.user.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`User with id ${id} not found`);
      }
      const user = await this.prisma.user.update({
        where: { id },
        data: { role: dto.role },
      });
      return this.toResponseDto(user);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update role for user ${id}`, error);
      throw error;
    }
  }

  /**
   * Reconcile one relational profile section against the incoming array
   * using a diff strategy instead of delete-all + recreate:
   *   - an item whose `id` the user already owns → UPDATE in place, so
   *     the row id is preserved across the save
   *   - an item with no id (or an id the user does NOT own) → CREATE
   *   - an owned row the client no longer sends → DELETE
   *
   * Ownership safety: a client could send an `id` belonging to another
   * user's row. We only ever update/keep ids present in `ownedIds` (the
   * caller's own rows); an unrecognised id falls through to CREATE, so a
   * forged id can never mutate or reveal another user's data.
   *
   * The Prisma operations are injected as `ops` so one implementation
   * serves education, experiences and projects without `any`-typed
   * delegate indexing.
   */
  private async reconcileProfileSection<TItem extends { id?: string }>(
    ownedIds: ReadonlySet<string>,
    incoming: readonly TItem[],
    ops: {
      update: (rowId: string, data: Omit<TItem, 'id'>) => Promise<unknown>;
      create: (data: Omit<TItem, 'id'>) => Promise<unknown>;
      deleteMany: (rowIds: string[]) => Promise<unknown>;
    },
  ): Promise<void> {
    const keptIds = new Set<string>();
    for (const item of incoming) {
      const { id: rowId, ...data } = item;
      if (rowId && ownedIds.has(rowId)) {
        keptIds.add(rowId);
        await ops.update(rowId, data);
      } else {
        await ops.create(data);
      }
    }
    const toDelete = [...ownedIds].filter((rowId) => !keptIds.has(rowId));
    if (toDelete.length > 0) await ops.deleteMany(toDelete);
  }

  /**
   * Updates the candidate profile for the authenticated user.
   *
   * Scalar fields (bio, targetRole, etc.) are updated in-place.
   * Relational fields (education, experiences, projects) are reconciled
   * by row id inside a transaction (see `reconcileProfileSection`): items
   * with a known id are updated in place so row ids survive the save,
   * items with no id are created, and previously-stored rows the client
   * no longer sends are deleted. This replaces the old delete-all +
   * recreate, which churned every row id on each save.
   *
   * Absent relational sections are left unchanged, enabling per-step wizard
   * submissions without clobbering sections the user hasn't touched yet.
   *
   * @param id   Clerk userId from request.auth.sub
   * @param dto  Partial profile fields to update
   */
  async updateProfile(
    id: string,
    dto: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    try {
      const existing = await this.prisma.user.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`User with id ${id} not found`);
      }

      const user = await this.prisma.$transaction(async (tx) => {
        // Reconcile relational sections only when the key is explicitly
        // provided. Each section is diffed by row id (see
        // `reconcileProfileSection`) so ids stay stable across saves.
        if (dto.education !== undefined) {
          const owned = await tx.education.findMany({
            where: { userId: id },
            select: { id: true },
          });
          await this.reconcileProfileSection(
            new Set(owned.map((r) => r.id)),
            dto.education,
            {
              update: (rowId, data) =>
                tx.education.update({ where: { id: rowId }, data }),
              create: (data) =>
                tx.education.create({ data: { ...data, userId: id } }),
              deleteMany: (rowIds) =>
                tx.education.deleteMany({
                  where: { id: { in: rowIds }, userId: id },
                }),
            },
          );
        }

        if (dto.experiences !== undefined) {
          const owned = await tx.experience.findMany({
            where: { userId: id },
            select: { id: true },
          });
          await this.reconcileProfileSection(
            new Set(owned.map((r) => r.id)),
            dto.experiences,
            {
              update: (rowId, data) =>
                tx.experience.update({ where: { id: rowId }, data }),
              create: (data) =>
                tx.experience.create({ data: { ...data, userId: id } }),
              deleteMany: (rowIds) =>
                tx.experience.deleteMany({
                  where: { id: { in: rowIds }, userId: id },
                }),
            },
          );
        }

        if (dto.projects !== undefined) {
          const owned = await tx.project.findMany({
            where: { userId: id },
            select: { id: true },
          });
          await this.reconcileProfileSection(
            new Set(owned.map((r) => r.id)),
            dto.projects,
            {
              update: (rowId, data) =>
                tx.project.update({ where: { id: rowId }, data }),
              create: (data) =>
                tx.project.create({ data: { ...data, userId: id } }),
              deleteMany: (rowIds) =>
                tx.project.deleteMany({
                  where: { id: { in: rowIds }, userId: id },
                }),
            },
          );
        }

        // Update scalar fields (undefined values are excluded by Prisma automatically)
        return tx.user.update({
          where: { id },
          data: {
            bio: dto.bio,
            targetRole: dto.targetRole,
            techStack: dto.techStack,
            experienceLevel: dto.experienceLevel,
            githubUrl: dto.githubUrl,
            resumeUrl: dto.resumeUrl,
            interviewLanguage: dto.interviewLanguage,
            interviewType: dto.interviewType,
          },
          include: PROFILE_INCLUDE,
        });
      });

      return this.toResponseDto(user);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update profile for user ${id}`, error);
      throw error;
    }
  }

  /**
   * Parses an uploaded resume (PDF) and persists the extracted raw text to
   * `User.cvText` so the Deep Evaluation engine can cross-reference CV claims
   * against in-interview performance.
   *
   * @param userId  Clerk userId from request.auth.sub
   * @param buffer  Raw PDF bytes from the multipart upload
   * @returns       Updated user profile (with relations loaded)
   */
  async uploadResume(userId: string, buffer: Buffer): Promise<UserResponseDto> {
    // Require a non-empty buffer — multer will never give us one but guard anyway
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Resume file is empty');
    }

    // Self-heal: if the caller is a valid Clerk user who never made it through
    // the onboarding flow (or whose row was wiped), provision the DB row on
    // the fly rather than failing with a 404.
    await this.ensureUserExists(userId);

    let cvText: string;
    try {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const result = await parser.getText();
        // Remove null bytes (0x00) which are invalid in PostgreSQL text fields
        cvText = result.text.replace(/\0/g, '').trim();
      } finally {
        await parser.destroy();
      }
    } catch (error) {
      this.logger.error(`Failed to parse resume PDF for user ${userId}`, error);
      throw new BadRequestException(
        'Could not parse the uploaded file. Please ensure it is a valid PDF.',
      );
    }

    if (!cvText) {
      throw new BadRequestException(
        'No readable text found in the PDF. Scanned/image-only resumes are not supported yet.',
      );
    }

    // Strip emails / phones / postal addresses before persistence. The
    // evaluator never needs them and storing the raw CV inflates our PII
    // blast radius. See `pii-redactor.ts` for the design rationale.
    const { text: redactedCvText, counts: redactionCounts } = redactPii(cvText);

    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { cvText: redactedCvText },
        include: PROFILE_INCLUDE,
      });
      this.logger.log(
        `Resume parsed for user ${userId} (${redactedCvText.length} chars stored, redacted ${redactionCounts.emails} emails, ${redactionCounts.phones} phones, ${redactionCounts.streets} addresses, ${redactionCounts.postalCodes} postal codes)`,
      );

      // Kick off the structured CV analysis pipeline. Currently mocked —
      // a real LLM call will replace the mock once the key arrives.
      // Failures here must never block the upload itself: the CV is already
      // persisted and the user can retry analysis from the web report.
      // We pass the *redacted* text downstream — Gemini doesn't need the PII
      // either, and consistency between stored cvText and analysed cvText
      // prevents subtle "the analysis mentions an email I can't see" bugs.
      try {
        await this.analyzeCvWithAi(redactedCvText, userId);
      } catch (analysisError) {
        this.logger.error(
          `CV analysis failed for user ${userId}, resume remains saved`,
          analysisError,
        );
      }

      return this.toResponseDto(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`User with id ${userId} not found`);
      }
      this.logger.error(`Failed to persist cvText for user ${userId}`, error);
      throw error;
    }
  }

  /**
   * Runs the structured CV analysis pipeline and persists the result to the
   * `CvAnalysis` table (one row per user, upserted on every re-upload).
   *
   * Primary engine is Google Gemini (`GeminiAnalysisService`) operating in
   * structured-JSON mode. When the API key is absent or Gemini returns an
   * unusable response we fall back to a deterministic mock so the product
   * keeps working in local dev and during outages. The source is tracked
   * through the logger (never the response) so we can tell at a glance
   * whether the analysis is real or mocked.
   *
   * @param cvText  Raw parsed CV text (from `User.cvText`).
   * @param userId  Clerk userId — primary key into `User` and `CvAnalysis`.
   */
  async analyzeCvWithAi(
    cvText: string,
    userId: string,
  ): Promise<CvAnalysisResponseDto> {
    // ── Concurrency dedup ──────────────────────────────────────────────
    // A candidate who re-uploads the SAME CV 5 times in 2 seconds used
    // to spawn 5 concurrent Gemini analyses. With this dedup, the 2nd-
    // through-5th calls all attach to the FIRST in-flight promise.
    //
    // The key folds in a hash of `cvText`, not just `userId`: a
    // candidate who uploads the wrong CV and then immediately uploads
    // the correct one must NOT have the second request attach to the
    // first CV's promise and silently receive an analysis of the
    // wrong document.
    const cacheKey = UsersService.cvAnalysisCacheKey(userId, cvText);
    const inFlight = this.inFlightCvAnalyses.get(cacheKey);
    if (inFlight) {
      this.logger.log(
        `CV analysis for user ${userId} is already in-flight (same CV), returning existing promise`,
      );
      return inFlight;
    }

    // ── Recency debounce ───────────────────────────────────────────────
    // Even if no analysis is currently in-flight, returning the last
    // analysis when it was generated very recently prevents the
    // "candidate spam-clicks resume upload after Gemini finishes"
    // scenario from costing us a second analysis.
    const recent = await this.prisma.cvAnalysis.findFirst({
      where: {
        userId,
        createdAt: {
          gte: new Date(Date.now() - UsersService.CV_ANALYSIS_DEBOUNCE_MS),
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recent) {
      this.logger.log(
        `Skipping CV analysis for user ${userId} — last analysis was ${Math.round(
          (Date.now() - recent.createdAt.getTime()) / 1000,
        )}s ago (within debounce window)`,
      );
      return this.toCvAnalysisDto(recent);
    }

    // ── Cache the promise so concurrent callers can attach ─────────────
    // `withTimeout` bounds the entry: even if Gemini hangs, the dedup
    // entry is removed within CV_ANALYSIS_TIMEOUT_MS so the user is
    // never permanently locked out of CV analysis on this pod.
    const promise = UsersService.withTimeout(
      this.doAnalyzeCv(cvText, userId),
      UsersService.CV_ANALYSIS_TIMEOUT_MS,
      `CV analysis for user ${userId}`,
    ).finally(() => {
      this.inFlightCvAnalyses.delete(cacheKey);
    });
    this.inFlightCvAnalyses.set(cacheKey, promise);
    return promise;
  }

  /**
   * The actual analyzer (was previously the body of analyzeCvWithAi).
   * Extracted so the outer method can wrap it with dedup + debounce
   * cheaply.
   */
  private async doAnalyzeCv(
    cvText: string,
    userId: string,
  ): Promise<CvAnalysisResponseDto> {
    // Charge upfront — analysis runs a paid Gemini call. Insufficient credits
    // throws 402 before any work happens.
    await this.credits.spend(userId, CREDIT_COSTS.CV_ANALYSIS, {
      reason: CreditTxnReason.ACTION_SPEND,
      referenceType: 'cv-analysis',
    });

    const context = await this.loadCandidateContext(userId);

    let analysis: StructuredCvAnalysis;
    let source: 'gemini' | 'mock';
    if (this.gemini.isConfigured()) {
      try {
        analysis = await this.gemini.analyze(cvText, context);
        source = 'gemini';
      } catch (error) {
        this.logger.error(
          `Gemini CV analysis failed for user ${userId}, falling back to mock`,
          error,
        );
        analysis = this.buildMockCvAnalysis(cvText);
        source = 'mock';
      }
    } else {
      analysis = this.buildMockCvAnalysis(cvText);
      source = 'mock';
    }

    try {
      // Every run produces a new row so the candidate keeps a full history.
      // The `(userId, createdAt)` composite index keeps "latest per user"
      // queries O(1) and the detail page lookups O(log n).
      //
      // The extended fields are stored as Prisma `Json?` columns — they
      // accept plain objects/arrays directly. Undefined keys are dropped
      // by Prisma automatically so legacy rows/mock fallback stay clean.
      const saved = await this.prisma.cvAnalysis.create({
        data: {
          userId,
          overallScore: analysis.overallScore,
          strengths: analysis.strengths,
          weaknesses: analysis.weaknesses,
          growthAreas: analysis.growthAreas,
          projectFeedback: analysis.projectFeedback,
          marketFit: analysis.marketFit,
          atsScore: analysis.atsScore,
          atsMissingKeywords: analysis.atsMissingKeywords ?? [],
          redFlags: analysis.redFlags as Prisma.InputJsonValue | undefined,
          starStories: analysis.starStories as
            | Prisma.InputJsonValue
            | undefined,
          portfolioIdeas: analysis.portfolioIdeas as
            | Prisma.InputJsonValue
            | undefined,
          linkedinOptimization: analysis.linkedinOptimization as
            | Prisma.InputJsonValue
            | undefined,
          source,
        },
      });
      this.logger.log(
        `CV analysis persisted for user ${userId} (source=${source}, overallScore=${saved.overallScore}, id=${saved.id})`,
      );
      return this.toCvAnalysisDto(saved);
    } catch (error) {
      this.logger.error(
        `Failed to persist CV analysis for user ${userId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Builds the `inFlightCvAnalyses` dedup-map key.
   *
   * Keyed by `userId` AND a content hash of the CV text — never
   * userId alone. The userId-only key had a correctness bug: a
   * candidate who uploaded the wrong CV and then, before the first
   * Gemini call returned, uploaded the correct one would have the
   * second request attach to the FIRST in-flight promise and
   * silently receive an analysis of the wrong document. Folding in a
   * content hash means only genuinely-identical re-uploads share a
   * promise.
   *
   * The hash is truncated to 16 hex chars — 64 bits of SHA-256 is far
   * more than enough to avoid collisions across one user's concurrent
   * uploads and keeps the map key compact.
   */
  private static cvAnalysisCacheKey(userId: string, cvText: string): string {
    const hash = createHash('sha256').update(cvText).digest('hex').slice(0, 16);
    return `${userId}:${hash}`;
  }

  /**
   * Races `promise` against a timeout. If `promise` has not settled
   * within `ms`, the returned promise rejects with a timeout error.
   *
   * Used to bound entries in `inFlightCvAnalyses`: a Gemini call that
   * hangs forever would otherwise leave its dedup entry in the map
   * permanently, locking the user out of CV analysis on this pod. The
   * timer is always cleared so a fast-resolving promise leaves no
   * dangling handle behind.
   */
  private static withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    label: string,
  ): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${label} timed out after ${ms}ms`)),
        ms,
      );
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  /**
   * Loads the minimal profile slice that sharpens the Gemini prompt. Returns
   * an empty context (not an error) when the user row is missing — the
   * candidate may still be mid-onboarding when the CV is uploaded.
   */
  private async loadCandidateContext(
    userId: string,
  ): Promise<CandidateContext> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { targetRole: true, experienceLevel: true, techStack: true },
      });
      if (!user) return {};
      return {
        targetRole: user.targetRole,
        experienceLevel: user.experienceLevel,
        techStack: user.techStack,
      };
    } catch {
      this.logger.warn(
        `Could not load candidate context for ${userId}, proceeding without it`,
      );
      return {};
    }
  }

  /**
   * Re-runs the AI analysis against the currently stored `cvText`, without
   * requiring a fresh PDF upload. Throws if no CV text is on file.
   */
  async regenerateCvAnalysis(userId: string): Promise<CvAnalysisResponseDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { cvText: true },
    });
    if (!user || !user.cvText) {
      throw new BadRequestException(
        'No CV text on file — upload a resume before regenerating the analysis.',
      );
    }
    return this.analyzeCvWithAi(user.cvText, userId);
  }

  /**
   * Returns the MOST RECENT CV analysis for the given user, or null if none
   * has been produced yet. This is what ElevenLabs and the dashboard consume
   * when they need "the current picture" of the candidate.
   */
  async findCvAnalysis(userId: string): Promise<CvAnalysisResponseDto | null> {
    try {
      const row = await this.prisma.cvAnalysis.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      return row ? this.toCvAnalysisDto(row) : null;
    } catch (error) {
      this.logger.error(
        `Failed to read latest CV analysis for user ${userId}`,
        error,
      );
      throw error;
    }
  }

  /**
   * Returns every CV analysis ever produced for a user, newest first. Powers
   * the `/resume-analysis` history list.
   */
  async listCvAnalyses(userId: string): Promise<CvAnalysisResponseDto[]> {
    try {
      const rows = await this.prisma.cvAnalysis.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((row) => this.toCvAnalysisDto(row));
    } catch (error) {
      this.logger.error(`Failed to list CV analyses for user ${userId}`, error);
      throw error;
    }
  }

  /**
   * Returns one specific CV analysis by id, scoped to the authenticated user.
   * Throws NotFoundException if no row with that id belongs to them — this
   * doubles as an ownership check so the detail endpoint can't leak another
   * candidate's analysis.
   */
  async findCvAnalysisById(
    userId: string,
    analysisId: string,
  ): Promise<CvAnalysisResponseDto> {
    const row = await this.prisma.cvAnalysis.findFirst({
      where: { id: analysisId, userId },
    });
    if (!row) {
      throw new NotFoundException(
        `CV analysis ${analysisId} not found for this user`,
      );
    }
    return this.toCvAnalysisDto(row);
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /**
   * Guarantees a `User` row exists for the given Clerk userId. If one is
   * missing we fetch the user from Clerk (the source of truth for auth) and
   * create a minimal platform record. Role defaults to CANDIDATE, overridden
   * by `publicMetadata.role` if the user already picked a role in Clerk.
   *
   * This is a request-time FALLBACK, not the primary sync path. The Clerk
   * webhook (`ClerkWebhookController` → `upsertFromClerk`) keeps the User
   * table in sync proactively; this self-heal only covers the brief race
   * window before a `user.created` webhook lands (or a dropped webhook),
   * keeping authenticated endpoints (resume upload, profile update…)
   * working for a user who skipped onboarding.
   */
  private async ensureUserExists(userId: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (existing) return;

    let email: string | undefined;
    let role: UserRole = UserRole.CANDIDATE;
    try {
      const clerkUser = await this.clerk.users.getUser(userId);
      email = clerkUser.emailAddresses[0]?.emailAddress;
      const metaRole = clerkUser.publicMetadata?.role;
      if (metaRole === UserRole.RECRUITER || metaRole === UserRole.CANDIDATE) {
        role = metaRole;
      }
    } catch (error) {
      this.logger.error(
        `Failed to fetch Clerk user ${userId} for auto-provisioning`,
        error,
      );
      throw new NotFoundException(
        `User with id ${userId} not found in Clerk — please sign in again.`,
      );
    }

    if (!email) {
      throw new BadRequestException(
        'Clerk account has no primary email — cannot provision platform user.',
      );
    }

    try {
      await this.prisma.user.create({ data: { id: userId, email, role } });
      this.logger.log(`Auto-provisioned missing user row for ${userId}`);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = Array.isArray(error.meta?.target)
          ? (error.meta?.target as string[])
          : [];

        // Collision on the primary key `id` means a concurrent request created
        // the row first — exactly the outcome we want, so we're done.
        if (target.includes('id')) return;

        // Collision on the unique `email` means a *different* userId in the
        // DB already claims this email. In dev this is usually a stale row
        // left over from a deleted Clerk account; we only auto-adopt if the
        // stale id no longer resolves in Clerk, otherwise we surface a real
        // 409 rather than letting the caller 404 with a misleading message.
        if (target.includes('email')) {
          await this.adoptOrRejectEmailCollision(userId, email, role);
          return;
        }
      }
      throw error;
    }

    // Defence in depth: after any of the branches above we expect a row with
    // `id = userId` to exist. If it doesn't, fail loudly with a precise error
    // so the caller never blindly falls through to a P2025 404.
    const confirmed = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!confirmed) {
      throw new NotFoundException(
        `Could not provision platform user for Clerk id ${userId} — please contact support.`,
      );
    }
  }

  /**
   * Resolves a P2002-on-email collision during auto-provisioning. If the
   * existing row is orphaned (its `id` no longer resolves in Clerk), we
   * delete it and retry the create so the current Clerk user adopts the
   * email. If the row is still owned by a live Clerk account we surface a
   * 409 instead — the caller must sign in with that account.
   */
  private async adoptOrRejectEmailCollision(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<void> {
    const stale = await this.prisma.user.findUnique({ where: { email } });
    if (!stale) {
      // Race: the row disappeared between the P2002 and the lookup. Just retry.
      await this.prisma.user.create({ data: { id: userId, email, role } });
      return;
    }

    let staleLive = false;
    try {
      await this.clerk.users.getUser(stale.id);
      staleLive = true;
    } catch {
      staleLive = false;
    }

    if (staleLive) {
      this.logger.warn(
        `Email ${email} is bound to active Clerk user ${stale.id}; refusing to adopt for ${userId}`,
      );
      throw new ConflictException(
        `Email ${email} is already linked to a different account — please sign in with that account.`,
      );
    }

    this.logger.warn(
      `Email ${email} was orphaned on stale user ${stale.id}; reassigning to ${userId}`,
    );
    await this.prisma.user.delete({ where: { id: stale.id } });
    await this.prisma.user.create({ data: { id: userId, email, role } });
  }

  /**
   * Deterministic, opinionated mock for the CV analysis LLM pipeline.
   *
   * The shape mirrors the `CvAnalysis` Prisma schema exactly. The copy is
   * written like a brutally honest senior staff engineer giving a scorecard —
   * this is deliberate so the frontend has real-looking content during
   * development. Extended fields (ATS, red flags, STAR, portfolio, LinkedIn)
   * are populated as well so the UI exercises the full layout without a
   * Gemini key in the loop.
   */
  private buildMockCvAnalysis(cvText: string): StructuredCvAnalysis {
    // Derive a cheap but variable score from the CV length so different
    // resumes don't all get the same number.
    const length = cvText.length;
    const overallScore = Math.min(
      92,
      Math.max(55, 55 + Math.floor(length / 120)),
    );
    // ATS score orbits overallScore but stays independent so the UI shows
    // the gap that a real resume typically has between "reads well" and
    // "will pass an automated filter".
    const atsScore = Math.min(95, Math.max(45, overallScore - 8));

    const redFlags: RedFlag[] = [
      {
        flag: 'Ambiguous titles — "Engineer" without seniority or scope hints — screeners cannot infer level at a glance.',
        severity: 'medium',
        defense:
          'I was an IC but owned the payments service end-to-end — 3 services, ~40 RPS, on-call rotation. I can walk you through the architecture if helpful.',
      },
      {
        flag: 'No quantified outcomes in shipped work — every bullet reads qualitatively, which will fail recruiter "impact" filters.',
        severity: 'high',
        defense:
          'The impact was real but not documented in the CV: we cut p95 latency from 820ms to 180ms and reduced weekly incidents from 4 to <1. Happy to share the Grafana dashboards.',
      },
      {
        flag: 'Short stint at the most recent company (<12 months) — may read as a job-hop signal.',
        severity: 'low',
        defense:
          'That role was a fixed-scope contract; I delivered the migration I was hired for and moved on, rather than extending into an open-ended IC seat.',
      },
    ];

    const starStories: StarStory[] = [
      {
        project: 'Payments reconciliation service (most recent role)',
        situation:
          'Daily reconciliation ran for 4+ hours and frequently failed overnight, blocking finance at open.',
        task: 'Own the rebuild end-to-end, cut runtime below 30 minutes and make it resumable on failure.',
        action:
          'Redesigned around an idempotent queue-backed pipeline, partitioned by merchant, with per-partition checkpoints in Postgres.',
        result:
          'Runtime fell from 4h to 18m, zero manual interventions in the following quarter, finance team closed books two hours earlier.',
      },
      {
        project: 'Legacy monolith → service extraction',
        situation:
          'A 400k-LOC Rails monolith blocked every team on shared deploys; lead times were measured in days.',
        task: 'Extract the notifications domain as a first standalone service without disrupting in-flight work.',
        action:
          'Strangler-fig approach: gRPC shim, dual-write period, read-path cutover behind a feature flag, then demolished the old module.',
        result:
          'Notifications team shipped independently within a sprint; deploy lead time for that surface went from 2 days to 20 minutes.',
      },
    ];

    const portfolioIdeas: PortfolioIdea[] = [
      {
        title: 'Webhook Replay & Observability Console',
        description:
          'A small self-hosted service that ingests webhook traffic, stores every payload, and lets you replay with full tracing. Surfaces retry storms and schema drift visually.',
        difficulty: 'medium',
        skillsPracticed: [
          'Distributed systems',
          'Idempotency',
          'Observability',
          'Postgres',
        ],
        whyItHelps:
          'Directly attacks the "thin system-design signal" and "observability underclaimed" weaknesses — you end up with a public artefact that demonstrates both.',
      },
      {
        title: 'SLO Budget Tracker for a Public API',
        description:
          'Pick a public open-data API, define 2-3 SLOs against it, and build a small dashboard that computes burn-rate alerts and a 28-day error budget.',
        difficulty: 'easy',
        skillsPracticed: [
          'SLOs',
          'Error budgets',
          'Prometheus / Grafana',
          'Alerting',
        ],
        whyItHelps:
          'Closes the "no reliability wins" weakness — you gain concrete vocabulary (burn-rate, budget, SLI) that interviewers probe for at senior level.',
      },
      {
        title: 'Stateful Workflow Engine (tiny Temporal clone)',
        description:
          'Implement a minimal durable-execution engine with retries, timers and compensation, on top of Postgres advisory locks. Ship a readable README with a sequence diagram.',
        difficulty: 'hard',
        skillsPracticed: [
          'Durable execution',
          'Consistency models',
          'Postgres internals',
          'Technical writing',
        ],
        whyItHelps:
          'Turns "system design" and "technical writing" into a single visible artefact — staff+ interviewers scan for exactly this kind of depth project.',
      },
    ];

    const linkedinOptimization: LinkedInOptimization = {
      headline:
        'Backend & Platform Engineer · TypeScript, Python, Postgres · Rebuilt a 4h reconciliation job down to 18m and shipped it with zero follow-up incidents',
      aboutSection:
        "I build backend systems that stop waking people up at 3am. Most of my work sits at the seam between product teams and platform — migrations, reliability projects, and the kind of cleanup that eventually earns compounding interest.\n\nRecently I owned a payments reconciliation rebuild: queue-backed, idempotent, resumable on failure. Runtime from 4h to 18m; finance closed books two hours earlier every morning after the cutover.\n\nI care about clear contracts, deterministic tests, and writing the design doc before the code. I'm at my best when a team is productive but a specific system is the bottleneck — that's the shape of problem I look for.",
      experienceBullets: [
        'Rebuilt daily reconciliation pipeline (Postgres + Redis + queue-backed workers); runtime 4h → 18m, zero manual interventions for the following quarter.',
        'Led strangler-fig extraction of the notifications domain out of a 400k-LOC monolith; deploy lead time for that surface went from 2 days to 20 minutes.',
        'Cut p95 API latency from 820ms to 180ms for the checkout surface by introducing read-path caching and batched outbound calls.',
        'Introduced per-service SLOs and error-budget alerting across 6 backend services; reduced weekly pages from 12 to <3 within two months.',
        'Mentored three mid-level engineers through their first on-call rotations and their first production incident retros.',
      ],
    };

    return {
      overallScore,
      strengths: [
        'Solid full-stack polyglot footprint — evidence of TypeScript, Python and a JVM language shipping in production.',
        'Demonstrated ownership of backend services: database modelling, API design and observability all appear on the CV.',
        'Cloud-native deployment experience (containerised workloads, managed Postgres/Redis) rather than purely local hobby work.',
        'Clear product-minded framing of work — outcomes and user impact are mentioned, not just technologies.',
      ],
      weaknesses: [
        'System design signal is thin — nothing on the CV describes cross-service boundaries, consistency trade-offs or load profiles.',
        'No explicit measurable performance or reliability wins (latency cut by X, error-rate reduced by Y) — achievements read qualitatively.',
        'Testing culture is underclaimed — no mention of integration tests, CI gates or coverage expectations on shipped code.',
        'Leadership / mentoring signal missing for the declared seniority — suggests IC-only experience which will show in behavioural rounds.',
      ],
      growthAreas: [
        'Distributed systems fundamentals: CAP trade-offs, queue-backed workflows, idempotency and at-least-once delivery.',
        'Production observability: structured logging, tracing, SLO definition and error budgeting.',
        'Formal testing pyramid: contract tests, property-based tests and deterministic integration suites.',
        'Technical writing — RFCs, design docs and post-mortems are the artefacts that unlock the next seniority band.',
      ],
      projectFeedback:
        'The portfolio projects show clear initiative but the architectural narrative is underdeveloped. ' +
        'The strongest entry is described at the feature level ("built X", "added Y") rather than at the ' +
        'systems level ("chose Postgres over DynamoDB because the access pattern is relational and ' +
        'throughput is <500 rps"). Adding that kind of trade-off reasoning would immediately move the ' +
        'CV up a bracket. One project clearly deserves a deep-dive README with a sequence diagram, ' +
        'capacity estimate and failure-mode table — pick the most complex one and invest a weekend in ' +
        'documenting it properly. Every reviewer who has hired at staff+ scans for exactly this artefact.',
      marketFit:
        'Against the declared target role the candidate is on the edge of mid-to-senior. The technical ' +
        'breadth is there, and the stack alignment is strong, but the CV will underperform in ' +
        'recruiter screens that filter on quantified impact and on system-design signal. In a live ' +
        'interview this profile typically loses points on scaling / reliability probes and wins them ' +
        'back on implementation and product instinct. The single highest-leverage edit is rewriting ' +
        'each bullet to lead with an outcome metric; the second is surfacing one deep-dive project.',
      atsScore,
      atsMissingKeywords: [
        'distributed systems',
        'event-driven architecture',
        'Kafka',
        'SLOs',
        'error budget',
        'observability',
        'OpenTelemetry',
        'integration testing',
        'CI/CD',
        'feature flags',
      ],
      redFlags,
      starStories,
      portfolioIdeas,
      linkedinOptimization,
    };
  }

  /**
   * Maps a Prisma CvAnalysis row to the outbound DTO.
   *
   * The extended fields live in Prisma `Json?` columns and therefore arrive
   * as `Prisma.JsonValue | null`. We narrow them here — once — so every
   * callsite downstream gets a fully-typed DTO rather than a bag of
   * `unknown`. Unparseable rows fall back to `undefined` so the frontend can
   * gracefully hide the relevant card without breaking the whole response.
   */
  private toCvAnalysisDto(row: CvAnalysis): CvAnalysisResponseDto {
    const dto = new CvAnalysisResponseDto();
    dto.id = row.id;
    dto.userId = row.userId;
    dto.overallScore = row.overallScore;
    dto.strengths = row.strengths;
    dto.weaknesses = row.weaknesses;
    dto.growthAreas = row.growthAreas;
    dto.projectFeedback = row.projectFeedback;
    dto.marketFit = row.marketFit;

    dto.atsScore = row.atsScore ?? undefined;
    dto.atsMissingKeywords =
      row.atsMissingKeywords && row.atsMissingKeywords.length > 0
        ? row.atsMissingKeywords
        : undefined;
    dto.redFlags = this.parseJsonArray<RedFlag, RedFlagDto>(
      row.redFlags,
      (e) => ({
        flag: e.flag,
        severity: e.severity,
        defense: e.defense,
      }),
    );
    dto.starStories = this.parseJsonArray<StarStory, StarStoryDto>(
      row.starStories,
      (e) => ({
        project: e.project,
        situation: e.situation,
        task: e.task,
        action: e.action,
        result: e.result,
      }),
    );
    dto.portfolioIdeas = this.parseJsonArray<PortfolioIdea, PortfolioIdeaDto>(
      row.portfolioIdeas,
      (e) => ({
        title: e.title,
        description: e.description,
        difficulty: e.difficulty,
        skillsPracticed: e.skillsPracticed,
        whyItHelps: e.whyItHelps,
      }),
    );
    dto.linkedinOptimization = this.parseJsonObject<
      LinkedInOptimization,
      LinkedInOptimizationDto
    >(row.linkedinOptimization, (e) => ({
      headline: e.headline,
      aboutSection: e.aboutSection,
      experienceBullets: e.experienceBullets,
    }));

    // 'gemini' = produced by the real LLM. 'mock' = deterministic fallback.
    // Surfacing this lets the UI tell the candidate "this is a placeholder,
    // re-run when Gemini is configured" instead of pretending it's real.
    dto.source = row.source === 'mock' ? 'mock' : 'gemini';

    dto.createdAt = row.createdAt;
    return dto;
  }

  /**
   * Helper: narrow a Prisma `Json?` array column into a typed DTO array,
   * returning `undefined` when the row is null or empty. The mapper only
   * runs on entries that are structurally objects — any stray primitive is
   * dropped silently.
   */
  private parseJsonArray<TShape, TDto>(
    value: Prisma.JsonValue | null,
    map: (entry: TShape) => TDto,
  ): TDto[] | undefined {
    if (!Array.isArray(value) || value.length === 0) return undefined;
    const out: TDto[] = [];
    for (const entry of value) {
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        out.push(map(entry as unknown as TShape));
      }
    }
    return out.length > 0 ? out : undefined;
  }

  /**
   * Helper: narrow a Prisma `Json?` object column into a typed DTO, returning
   * `undefined` for null / non-object values.
   */
  private parseJsonObject<TShape, TDto>(
    value: Prisma.JsonValue | null,
    map: (entry: TShape) => TDto,
  ): TDto | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return undefined;
    }
    return map(value as unknown as TShape);
  }

  /** Maps a Prisma User (with optional loaded relations) to the outbound DTO. */
  private toResponseDto(user: UserWithRelations): UserResponseDto {
    const dto = new UserResponseDto();
    dto.id = user.id;
    dto.email = user.email;
    dto.role = user.role;
    dto.bio = user.bio;
    dto.targetRole = user.targetRole;
    dto.techStack = user.techStack;
    dto.experienceLevel = user.experienceLevel;
    dto.githubUrl = user.githubUrl;
    dto.resumeUrl = user.resumeUrl;
    dto.hasResume = Boolean(user.cvText && user.cvText.length > 0);
    dto.interviewLanguage = user.interviewLanguage;
    dto.interviewType = user.interviewType;
    dto.education = (user.education ?? []).map((e) => ({
      id: e.id,
      school: e.school,
      degree: e.degree,
      fieldOfStudy: e.fieldOfStudy,
      startDate: e.startDate,
      endDate: e.endDate,
      activities: e.activities,
    }));
    dto.experiences = (user.experiences ?? []).map((e) => ({
      id: e.id,
      company: e.company,
      role: e.role,
      startDate: e.startDate,
      endDate: e.endDate,
      description: e.description,
    }));
    dto.projects = (user.projects ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      description: p.description,
      url: p.url,
    }));
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    return dto;
  }
}
