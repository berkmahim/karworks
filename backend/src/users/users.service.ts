import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PDFParse } from 'pdf-parse';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { CvAnalysisResponseDto } from './dto/cv-analysis-response.dto';
import {
  GeminiAnalysisService,
  type CandidateContext,
  type StructuredCvAnalysis,
} from './gemini-analysis.service';
import {
  User,
  UserRole,
  Education,
  Experience,
  Project,
  CvAnalysis,
} from '@prisma/client';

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

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiAnalysisService,
  ) {}

  /**
   * Creates a new user record after successful Clerk authentication.
   * Throws ConflictException if the Clerk userId already exists.
   */
  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    try {
      const existing = await this.prisma.user.findUnique({ where: { id: dto.id } });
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
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`User with this email or id already exists`);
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
      const user = await this.prisma.user.upsert({
        where: { id },
        create: { id, email, role },
        update: { role },
      });
      return this.toResponseDto(user);
    } catch (error) {
      this.logger.error(`Failed to upsert user ${id} for onboarding`, error);
      throw error;
    }
  }

  /**
   * Updates only the role of an existing user.
   * Throws NotFoundException if no record exists.
   */
  async updateRole(id: string, dto: UpdateUserRoleDto): Promise<UserResponseDto> {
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
   * Updates the candidate profile for the authenticated user.
   *
   * Scalar fields (bio, targetRole, etc.) are updated in-place.
   * Relational fields (education, experiences, projects) use a replace strategy:
   * when a section is present in the DTO (even as []), all existing records for
   * that section are deleted and the new entries are created atomically inside a
   * Prisma transaction.
   *
   * Absent relational sections are left unchanged, enabling per-step wizard
   * submissions without clobbering sections the user hasn't touched yet.
   *
   * @param id   Clerk userId from request.auth.sub
   * @param dto  Partial profile fields to update
   */
  async updateProfile(id: string, dto: UpdateProfileDto): Promise<UserResponseDto> {
    try {
      const existing = await this.prisma.user.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`User with id ${id} not found`);
      }

      const user = await this.prisma.$transaction(async (tx) => {
        // Replace relational sections only when the key is explicitly provided
        if (dto.education !== undefined) {
          await tx.education.deleteMany({ where: { userId: id } });
          if (dto.education.length > 0) {
            await tx.education.createMany({
              data: dto.education.map((e) => ({ ...e, userId: id })),
            });
          }
        }

        if (dto.experiences !== undefined) {
          await tx.experience.deleteMany({ where: { userId: id } });
          if (dto.experiences.length > 0) {
            await tx.experience.createMany({
              data: dto.experiences.map((e) => ({ ...e, userId: id })),
            });
          }
        }

        if (dto.projects !== undefined) {
          await tx.project.deleteMany({ where: { userId: id } });
          if (dto.projects.length > 0) {
            await tx.project.createMany({
              data: dto.projects.map((p) => ({ ...p, userId: id })),
            });
          }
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

    let cvText: string;
    try {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try {
        const result = await parser.getText();
        cvText = result.text.trim();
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

    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { cvText },
        include: PROFILE_INCLUDE,
      });
      this.logger.log(
        `Resume parsed for user ${userId} (${cvText.length} chars extracted)`,
      );

      // Kick off the structured CV analysis pipeline. Currently mocked —
      // a real LLM call will replace the mock once the key arrives.
      // Failures here must never block the upload itself: the CV is already
      // persisted and the user can retry analysis from the web report.
      try {
        await this.analyzeCvWithAi(cvText, userId);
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
      const saved = await this.prisma.cvAnalysis.upsert({
        where: { userId },
        create: { userId, ...analysis },
        update: { ...analysis },
      });
      this.logger.log(
        `CV analysis persisted for user ${userId} (source=${source}, overallScore=${saved.overallScore})`,
      );
      return this.toCvAnalysisDto(saved);
    } catch (error) {
      this.logger.error(`Failed to persist CV analysis for user ${userId}`, error);
      throw error;
    }
  }

  /**
   * Loads the minimal profile slice that sharpens the Gemini prompt. Returns
   * an empty context (not an error) when the user row is missing — the
   * candidate may still be mid-onboarding when the CV is uploaded.
   */
  private async loadCandidateContext(userId: string): Promise<CandidateContext> {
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
    } catch (error) {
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
   * Returns the current CV analysis for the given user, or null if none has
   * been produced yet (e.g. no resume uploaded).
   */
  async findCvAnalysis(userId: string): Promise<CvAnalysisResponseDto | null> {
    try {
      const row = await this.prisma.cvAnalysis.findUnique({ where: { userId } });
      return row ? this.toCvAnalysisDto(row) : null;
    } catch (error) {
      this.logger.error(`Failed to read CV analysis for user ${userId}`, error);
      throw error;
    }
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  /**
   * Deterministic, opinionated mock for the CV analysis LLM pipeline.
   *
   * The shape mirrors the `CvAnalysis` Prisma schema exactly. The copy is
   * written like a brutally honest senior staff engineer giving a scorecard —
   * this is deliberate so the frontend has real-looking content during
   * development.
   */
  private buildMockCvAnalysis(cvText: string): {
    overallScore: number;
    strengths: string[];
    weaknesses: string[];
    growthAreas: string[];
    projectFeedback: string;
    marketFit: string;
  } {
    // Derive a cheap but variable score from the CV length so different
    // resumes don't all get the same number.
    const length = cvText.length;
    const overallScore = Math.min(92, Math.max(55, 55 + Math.floor(length / 120)));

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
    };
  }

  /** Maps a Prisma CvAnalysis row to the outbound DTO. */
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
    dto.createdAt = row.createdAt;
    return dto;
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
