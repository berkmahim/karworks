import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User, UserRole } from '@prisma/client';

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
      this.logger.error('Failed to create user', error);
      throw error;
    }
  }

  /**
   * Finds a single user by their Clerk userId.
   * Throws NotFoundException if no record exists.
   */
  async findOne(id: string): Promise<UserResponseDto> {
    try {
      const user = await this.prisma.user.findUnique({ where: { id } });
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
   * Updates the candidate profile fields for the authenticated user.
   * Only the fields present in the DTO are written — absent fields are ignored.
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

      const user = await this.prisma.user.update({
        where: { id },
        data: {
          bio: dto.bio,
          targetRole: dto.targetRole,
          techStack: dto.techStack,
          experienceLevel: dto.experienceLevel,
          githubUrl: dto.githubUrl,
          resumeUrl: dto.resumeUrl,
        },
      });

      return this.toResponseDto(user);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(`Failed to update profile for user ${id}`, error);
      throw error;
    }
  }

  /** Maps a Prisma User model to the outbound UserResponseDto. */
  private toResponseDto(user: User): UserResponseDto {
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
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    return dto;
  }
}
