import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { User } from '../../generated/prisma';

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

  /** Maps a Prisma User model to the outbound UserResponseDto. */
  private toResponseDto(user: User): UserResponseDto {
    const dto = new UserResponseDto();
    dto.id = user.id;
    dto.email = user.email;
    dto.role = user.role;
    dto.createdAt = user.createdAt;
    dto.updatedAt = user.updatedAt;
    return dto;
  }
}
