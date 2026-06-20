import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { ApplicationsService } from './applications.service';
import {
  ApplicationListResponseDto,
  ApplicationResponseDto,
  AssignmentSubmissionResponseDto,
  CandidateApplicationListQueryDto,
  CandidateApplyToJobDto,
  SubmitAssignmentDto,
} from './dto/application-workflow.dto';

/**
 * Candidate-facing application workflow. Candidates can apply to public jobs,
 * track their stage timeline, withdraw, and submit assignment revisions. All
 * reads are scoped to `req.auth.sub`; recruiter-only fields are filtered by
 * the service response mapper.
 */
@ApiTags('candidate-applications')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('applications')
export class CandidateApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post('jobs/:jobId')
  @ApiOperation({
    summary: 'Apply to a job and create a stage-based application',
    description:
      'Creates one active application for the authenticated candidate and job. ' +
      'Duplicate active applications are rejected server-side.',
  })
  @ApiParam({ name: 'jobId', description: 'JobPosting UUID' })
  @ApiResponse({ status: 201, type: ApplicationResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 403, description: 'Job is closed or expired' })
  @ApiResponse({ status: 404, description: 'Job or user profile not found' })
  @ApiResponse({
    status: 409,
    description: 'Active application already exists',
  })
  apply(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', new ParseUUIDPipe()) jobId: string,
    @Body() dto: CandidateApplyToJobDto,
  ): Promise<ApplicationResponseDto> {
    return this.applications.applyToJob(
      req.auth.sub,
      jobId,
      dto.idempotencyKey,
    );
  }

  @Get()
  @ApiOperation({ summary: "List the authenticated candidate's applications" })
  @ApiResponse({ status: 200, type: ApplicationListResponseDto })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: CandidateApplicationListQueryDto,
  ): Promise<ApplicationListResponseDto> {
    return this.applications.listCandidateApplications(req.auth.sub, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one candidate application timeline' })
  @ApiParam({ name: 'id', description: 'JobApplication UUID' })
  @ApiResponse({ status: 200, type: ApplicationResponseDto })
  @ApiResponse({ status: 404, description: 'Application not found' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApplicationResponseDto> {
    return this.applications.getCandidateApplication(req.auth.sub, id);
  }

  @Post(':id/withdraw')
  @ApiOperation({
    summary: 'Withdraw an application',
    description:
      'Withdrawn applications become read-only for candidates but remain visible ' +
      'to recruiters for audit/history.',
  })
  @ApiParam({ name: 'id', description: 'JobApplication UUID' })
  @ApiResponse({ status: 201, type: ApplicationResponseDto })
  @ApiResponse({ status: 404, description: 'Application not found' })
  @ApiResponse({ status: 409, description: 'Application is already closed' })
  withdraw(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApplicationResponseDto> {
    return this.applications.withdrawCandidateApplication(req.auth.sub, id);
  }

  @Post('assignments/:assignmentId/submissions')
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({
    summary: 'Submit or revise an assignment',
    description:
      'Creates an immutable submission attempt. The previous attempts remain ' +
      'visible; submissions are blocked after the server-side deadline passes.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'assignmentId', description: 'ApplicationAssignment UUID' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        linkUrl: {
          type: 'string',
          description: 'Candidate-provided URL when links are allowed.',
        },
        idempotencyKey: {
          type: 'string',
          description: 'Client-generated retry key.',
        },
        file: {
          type: 'string',
          format: 'binary',
          description: 'Assignment file when uploads are allowed.',
        },
      },
    },
  })
  @ApiResponse({ status: 201, type: AssignmentSubmissionResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid submission payload/file' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  @ApiResponse({
    status: 409,
    description: 'Deadline passed or revisions blocked',
  })
  submitAssignment(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', new ParseUUIDPipe()) assignmentId: string,
    @Body() dto: SubmitAssignmentDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<AssignmentSubmissionResponseDto> {
    return this.applications.submitAssignment(
      req.auth.sub,
      assignmentId,
      dto,
      file,
    );
  }
}
