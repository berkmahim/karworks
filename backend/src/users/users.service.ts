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
import { User, UserRole, Education, Experience, Project } from '@prisma/client';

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

  constructor(private readonly prisma: PrismaService) {}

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

  // ── Private helpers ────────────────────────────────────────────────────────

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
