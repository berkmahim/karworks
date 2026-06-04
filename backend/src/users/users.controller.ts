import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { FileFilterCallback } from 'multer';
import type { Response } from 'express';
import { MulterExceptionFilter } from '../common/filters/multer-exception.filter';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { UsersService } from './users.service';
import { GdprService } from './gdpr.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { OnboardingStateDto, UpdateOnboardingDto } from './dto/onboarding.dto';
import { CvAnalysisResponseDto } from './dto/cv-analysis-response.dto';
import { AnonymizeAccountResponseDto } from './dto/data-export.dto';
import { NotFoundException } from '@nestjs/common';

// 10 MB cap — generous for a resume, tight enough to prevent abuse
const RESUME_MAX_BYTES = 10 * 1024 * 1024;

/**
 * Multer options for the resume upload.
 *
 * `limits.fileSize` is the load-bearing setting: it makes Multer abort
 * the stream the moment the cap is exceeded, so a malicious 500 MB
 * "resume" is never buffered into memory. Checking `file.size` only in
 * the route handler (as the code did before) is too late — by then the
 * whole file is already in memory, which is the DoS the cap prevents.
 * `fileFilter` rejects non-PDF uploads before any buffering happens.
 */
const RESUME_UPLOAD_OPTIONS = {
  limits: { fileSize: RESUME_MAX_BYTES, files: 1 },
  fileFilter: (
    _req: unknown,
    file: Express.Multer.File,
    cb: FileFilterCallback,
  ): void => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new BadRequestException('Only PDF resumes are supported.'));
    }
  },
};

/**
 * UsersController exposes REST endpoints for user registration and lookup.
 * All routes require a valid Clerk JWT via ClerkAuthGuard.
 */
@ApiTags('users')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly gdpr: GdprService,
  ) {}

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
  @ApiResponse({
    status: 201,
    description: 'User synced successfully',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Body user id does not match authenticated Clerk user',
  })
  sync(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateUserDto,
  ): Promise<UserResponseDto> {
    if (dto.id !== req.auth.sub) {
      throw new ForbiddenException(
        'Cannot sync a user record for another Clerk account',
      );
    }
    return this.usersService.upsertForOnboarding(dto.id, dto.email, dto.role);
  }

  @Post()
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Called once after a user completes Clerk sign-up. Persists the Clerk ' +
      'userId alongside email and role in the platform database.',
  })
  @ApiResponse({
    status: 201,
    description: 'User created successfully',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 409, description: 'User already exists' })
  create(@Body() dto: CreateUserDto): Promise<UserResponseDto> {
    return this.usersService.create(dto);
  }

  @Post('resume')
  // Each upload runs PDF parsing + a Gemini call. Cap at 5/min per IP to
  // bound both compute cost and our Gemini bill against accidental abuse.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('file', RESUME_UPLOAD_OPTIONS))
  // Translates Multer's LIMIT_FILE_SIZE abort into a clean 413.
  @UseFilters(MulterExceptionFilter)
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
        file: {
          type: 'string',
          format: 'binary',
          description: 'Resume PDF (max 10 MB)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Resume parsed and saved',
    type: UserResponseDto,
  })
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

  @Get('me/cv-analysis')
  @ApiOperation({
    summary: "Fetch the authenticated user's LATEST CV analysis",
    description:
      'Returns the most recent structured CV analysis (strengths, weaknesses, ' +
      'growth areas, project feedback, market fit). 404 if no resume has ' +
      'been uploaded yet or analysis has not been produced. ' +
      'Consumed by the dashboard snapshot + ElevenLabs prompt injection.',
  })
  @ApiResponse({
    status: 200,
    description: 'Latest CV analysis',
    type: CvAnalysisResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'No CV analysis available' })
  async getMyCvAnalysis(
    @Req() req: AuthenticatedRequest,
  ): Promise<CvAnalysisResponseDto> {
    const analysis = await this.usersService.findCvAnalysis(req.auth.sub);
    if (!analysis) {
      throw new NotFoundException(
        'No CV analysis is available — upload a resume first.',
      );
    }
    return analysis;
  }

  @Get('me/cv-analyses')
  @ApiOperation({
    summary: 'List every CV analysis for the authenticated user',
    description:
      'Returns the full history of analyses, newest first. Powers the ' +
      '`/resume-analysis` list page. Empty array if none exist yet.',
  })
  @ApiResponse({
    status: 200,
    description: 'List of CV analyses (may be empty)',
    type: CvAnalysisResponseDto,
    isArray: true,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  listMyCvAnalyses(
    @Req() req: AuthenticatedRequest,
  ): Promise<CvAnalysisResponseDto[]> {
    return this.usersService.listCvAnalyses(req.auth.sub);
  }

  @Get('me/cv-analyses/:id')
  @ApiOperation({
    summary: 'Fetch a specific CV analysis by id (scoped to the user)',
    description:
      'Returns one stored analysis. The `id` must belong to the authenticated ' +
      'user — a mismatch returns 404 rather than leaking existence across ' +
      'accounts. Powers the `/resume-analysis/[id]` detail page.',
  })
  @ApiParam({
    name: 'id',
    description: 'CvAnalysis uuid',
    example: '8b1c3ef0-1e4f-4e09-9b5b-0e7c0b2b6d2a',
  })
  @ApiResponse({
    status: 200,
    description: 'CV analysis found',
    type: CvAnalysisResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 404,
    description: 'Not found or not owned by this user',
  })
  getMyCvAnalysisById(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<CvAnalysisResponseDto> {
    return this.usersService.findCvAnalysisById(req.auth.sub, id);
  }

  @Post('me/cv-analysis/regenerate')
  // Regenerate hits Gemini directly. 5/min per IP is plenty for a human
  // re-running an analysis and stops scripted refresh loops cold.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: "Regenerate the authenticated user's CV analysis",
    description:
      'Re-runs the structured AI analysis against the stored `cvText` and ' +
      'upserts the `CvAnalysis` row. Useful when the user wants a fresh take ' +
      'without re-uploading the PDF.',
  })
  @ApiResponse({
    status: 201,
    description: 'CV analysis regenerated',
    type: CvAnalysisResponseDto,
  })
  @ApiResponse({ status: 400, description: 'No CV text on file' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  async regenerateMyCvAnalysis(
    @Req() req: AuthenticatedRequest,
  ): Promise<CvAnalysisResponseDto> {
    return this.usersService.regenerateCvAnalysis(req.auth.sub);
  }

  @Patch('profile')
  @ApiOperation({
    summary: "Update the authenticated user's candidate profile",
    description:
      'Partial update — only fields present in the request body are written. ' +
      'The userId is sourced from the Clerk JWT, never the body.',
  })
  @ApiResponse({
    status: 200,
    description: 'Profile updated',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    return this.usersService.updateProfile(req.auth.sub, dto);
  }

  @Get('me/export')
  // Assembles the user's entire data graph in one query — cap it so a
  // scripted loop can't hammer the DB. A human exercising their GDPR right
  // never needs more than a handful per minute.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: "Export ALL of the authenticated user's personal data (GDPR)",
    description:
      'Returns a downloadable JSON file containing every record the platform ' +
      'stores about the caller — profile, education, experiences, projects, ' +
      'CV analyses, interviews (with scorecards, evaluations, coding ' +
      'submissions and hints) and sequential flows. Self-scoped to the Clerk ' +
      'JWT subject; one user can never export another’s data.',
  })
  @ApiProduces('application/json')
  @ApiOkResponse({
    description: 'Downloadable JSON data export',
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async exportMyData(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ): Promise<void> {
    const data = await this.gdpr.exportUserData(req.auth.sub);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="karworks-data-export.json"',
    );
    res.send(JSON.stringify(data, null, 2));
  }

  @Delete('me')
  // Destructive + transactional. Tighten beyond the global 60/min so a
  // runaway client can't spam the scrub transaction.
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Delete the authenticated user’s account (GDPR erasure)',
    description:
      'Soft-deletes the caller: every personal-data field across their graph ' +
      '(profile, transcripts, CV text, code, narrative feedback) is scrubbed ' +
      'in place inside a transaction and the account is stamped as ' +
      'anonymized. Rows are retained — not hard-deleted — so aggregate ' +
      'analytics and audit history survive. Idempotent. Self-scoped to the ' +
      'Clerk JWT subject. Note: this does NOT delete the Clerk identity; the ' +
      'client should sign the user out / delete the Clerk user separately.',
  })
  @ApiOkResponse({ type: AnonymizeAccountResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  deleteMyAccount(
    @Req() req: AuthenticatedRequest,
  ): Promise<AnonymizeAccountResponseDto> {
    return this.gdpr.anonymizeAccount(req.auth.sub);
  }

  @Get('me/onboarding')
  @ApiOperation({
    summary: "Read the caller's onboarding tour state",
    description:
      'Returns `{ completedAt, dismissedAt }` (ISO strings or null). Both null ' +
      'means the first-run spotlight tour should auto-start. Self-scoped to ' +
      'the Clerk JWT subject.',
  })
  @ApiResponse({ status: 200, type: OnboardingStateDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  getOnboarding(@Req() req: AuthenticatedRequest): Promise<OnboardingStateDto> {
    return this.usersService.getOnboarding(req.auth.sub);
  }

  @Patch('me/onboarding')
  @ApiOperation({
    summary: "Update the caller's onboarding tour state",
    description:
      'Stamps `completedAt` (when `completed`) and/or `dismissedAt` (when ' +
      '`dismissed`) to now. Self-scoped to the Clerk JWT subject — no `:id` in ' +
      'the path, so there is no cross-account surface.',
  })
  @ApiResponse({ status: 200, type: OnboardingStateDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateOnboarding(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateOnboardingDto,
  ): Promise<OnboardingStateDto> {
    return this.usersService.updateOnboarding(req.auth.sub, dto);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get the authenticated user by Clerk userId',
    description:
      'Returns the full user profile. The `id` MUST match the authenticated ' +
      'Clerk user — a recruiter reads candidate profiles through the ' +
      'org-scoped /recruiter/candidates endpoints, never this one, so a ' +
      'mismatch is rejected to prevent cross-account profile (PII) reads.',
  })
  @ApiParam({
    name: 'id',
    description: 'Clerk userId (must be the caller’s own id)',
    example: 'user_2abc123xyz',
  })
  @ApiResponse({
    status: 200,
    description: 'User found',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Requested id does not match the authenticated user',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<UserResponseDto> {
    if (id !== req.auth.sub) {
      throw new ForbiddenException(
        'Cannot read another user’s profile through this endpoint',
      );
    }
    return this.usersService.findOne(id);
  }

  @Patch(':id/role')
  @ApiOperation({
    summary: "Update the authenticated user's platform role",
    description:
      'Updates the role in the platform database. The `id` MUST match the ' +
      'authenticated Clerk user — a caller can never change another ' +
      "account's role through this endpoint.",
  })
  @ApiParam({
    name: 'id',
    description: 'Clerk userId (must be the caller’s own id)',
    example: 'user_2abc123xyz',
  })
  @ApiResponse({
    status: 200,
    description: 'Role updated',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({
    status: 403,
    description: 'Requested id does not match the authenticated user',
  })
  @ApiResponse({ status: 404, description: 'User not found' })
  updateRole(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
  ): Promise<UserResponseDto> {
    if (id !== req.auth.sub) {
      throw new ForbiddenException(
        'Cannot change another user’s role through this endpoint',
      );
    }
    return this.usersService.updateRole(id, dto);
  }
}
