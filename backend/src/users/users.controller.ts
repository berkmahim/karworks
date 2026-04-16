import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserResponseDto } from './dto/user-response.dto';

// 10 MB cap — generous for a resume, tight enough to prevent abuse
const RESUME_MAX_BYTES = 10 * 1024 * 1024;

/**
 * UsersController exposes REST endpoints for user registration and lookup.
 * All routes require a valid Clerk JWT via ClerkAuthGuard.
 */
@ApiTags('users')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * POST /users/sync — Upsert the authenticated user during onboarding.
   * Creates the record if it doesn't exist, otherwise updates the role.
   * This is the preferred onboarding endpoint — a single atomic call replaces
   * the POST + 409 + PATCH fallback pattern.
   */
  @Post('sync')
  @ApiOperation({
    summary: 'Upsert user during onboarding',
    description:
      'Atomically creates or updates the platform user record. ' +
      'Called once after the user selects their role on the onboarding page.',
  })
  @ApiResponse({ status: 201, description: 'User synced successfully', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  sync(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
    return this.usersService.upsertForOnboarding(dto.id, dto.email, dto.role);
  }

  @Post()
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Called once after a user completes Clerk sign-up. Persists the Clerk ' +
      'userId alongside email and role in the platform database.',
  })
  @ApiResponse({ status: 201, description: 'User created successfully', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
    return this.usersService.create(dto);
  }

  @Post('resume')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: "Upload and parse the authenticated user's resume",
    description:
      'Accepts a PDF upload, extracts the raw text, and persists it to ' +
      'User.cvText so the Deep Evaluation engine can cross-reference CV ' +
      'claims with in-interview performance.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary', description: 'Resume PDF (max 10 MB)' },
      },
      required: ['file'],
    },
  })
  @ApiResponse({ status: 201, description: 'Resume parsed and saved', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid file or unreadable PDF' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  uploadResume(
    @Req() req: AuthenticatedRequest,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
      }),
    )
    file: Express.Multer.File,
  ): Promise<UserResponseDto> {
    if (file.size > RESUME_MAX_BYTES) {
      throw new BadRequestException('Resume file is too large (max 10 MB).');
    }
    if (file.mimetype !== 'application/pdf') {
      throw new BadRequestException('Only PDF resumes are supported.');
    }
    return this.usersService.uploadResume(req.auth.sub, file.buffer);
  }

  @Patch('profile')
  @ApiOperation({
    summary: 'Update the authenticated user\'s candidate profile',
    description:
      'Partial update — only fields present in the request body are written. ' +
      'The userId is sourced from the Clerk JWT, never the body.',
  })
  @ApiResponse({ status: 200, description: 'Profile updated', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    return this.usersService.updateProfile(req.auth.sub, dto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a user by Clerk userId',
    description: 'Returns the full user profile for the given Clerk userId.',
  })
  @ApiParam({ name: 'id', description: 'Clerk userId', example: 'user_2abc123xyz' })
  @ApiResponse({ status: 200, description: 'User found', type: UserResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  findOne(@Param('id') id: string): Promise<UserResponseDto> {
    return this.usersService.findOne(id);
  }

  @Patch(':id/role')
  @ApiOperation({
    summary: 'Update a user\'s platform role',
    description:
      'Called during onboarding after Clerk publicMetadata has been updated. ' +
      'Updates the role in the platform database to stay in sync.',
  })
  @ApiParam({ name: 'id', description: 'Clerk userId', example: 'user_2abc123xyz' })
  @ApiResponse({ status: 200, description: 'Role updated', type: UserResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateRole(
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
  ): Promise<UserResponseDto> {
    return this.usersService.updateRole(id, dto);
  }
}
