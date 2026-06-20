import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { ApplicationsService } from './applications.service';
import {
  ApplicationAssignmentResponseDto,
  ApplicationListResponseDto,
  ApplicationResponseDto,
  ApplicationStageResponseDto,
  AssignmentReviewResponseDto,
  CreateAssignmentDto,
  CreateStageNoteDto,
  CreateWorkflowVersionDto,
  DownloadAssignmentFileResponseDto,
  ExtendAssignmentDeadlineDto,
  ListApplicationsQueryDto,
  RecruiterCreateApplicationDto,
  ReviewAssignmentSubmissionDto,
  UpdateApplicationStatusDto,
} from './dto/application-workflow.dto';

/**
 * Recruiter-side ATS workflow API. Every query is scoped by the active Clerk
 * organization from the session token; cross-tenant ids return 404 rather than
 * leaking existence.
 */
@ApiTags('recruiter-applications')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/applications')
export class RecruiterApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get('jobs/:jobId/workflow-version')
  @ApiOperation({
    summary: 'Get the active workflow version for a job',
    description:
      'Returns the recruiter-configured stage definitions that new applications ' +
      'will use. Existing applications keep their own copied stage snapshots.',
  })
  @ApiParam({ name: 'jobId', description: 'JobPosting UUID' })
  @ApiResponse({ status: 200, type: [ApplicationStageResponseDto] })
  @ApiResponse({
    status: 404,
    description: 'Job not found in this organization',
  })
  getActiveWorkflowVersion(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', new ParseUUIDPipe()) jobId: string,
  ): Promise<ApplicationStageResponseDto[]> {
    return this.applications.getActiveWorkflowVersion(req.auth.orgId!, jobId);
  }

  @Post('jobs/:jobId/workflow-versions')
  @ApiOperation({
    summary: 'Create a new immutable workflow version for a job',
    description:
      'Existing applications keep their current stage definition snapshot. New ' +
      'applications use this active version.',
  })
  @ApiParam({ name: 'jobId', description: 'JobPosting UUID' })
  @ApiResponse({ status: 201, type: [ApplicationStageResponseDto] })
  @ApiResponse({
    status: 404,
    description: 'Job not found in this organization',
  })
  createWorkflowVersion(
    @Req() req: AuthenticatedRequest,
    @Param('jobId', new ParseUUIDPipe()) jobId: string,
    @Body() dto: CreateWorkflowVersionDto,
  ): Promise<ApplicationStageResponseDto[]> {
    return this.applications.createWorkflowVersion(
      req.auth.orgId!,
      req.auth.sub,
      jobId,
      dto,
    );
  }

  @Post()
  @ApiOperation({
    summary: 'Manually create an application for a sourced candidate',
    description:
      'Supports recruiter-created, referral, imported, and external-source ' +
      'applications. If a platform candidate exists for the email, it is linked.',
  })
  @ApiResponse({ status: 201, type: ApplicationResponseDto })
  @ApiResponse({
    status: 404,
    description: 'Job not found in this organization',
  })
  @ApiResponse({
    status: 409,
    description: 'Active application already exists',
  })
  createApplication(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecruiterCreateApplicationDto,
  ): Promise<ApplicationResponseDto> {
    return this.applications.createRecruiterApplication(
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }

  @Get()
  @ApiOperation({
    summary: 'List applications with recruiter filters/search/sorting',
  })
  @ApiResponse({ status: 200, type: ApplicationListResponseDto })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: ListApplicationsQueryDto,
  ): Promise<ApplicationListResponseDto> {
    return this.applications.listRecruiterApplications(req.auth.orgId!, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one application with stages and activity' })
  @ApiParam({ name: 'id', description: 'JobApplication UUID' })
  @ApiResponse({ status: 200, type: ApplicationResponseDto })
  @ApiResponse({ status: 404, description: 'Application not found' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ApplicationResponseDto> {
    return this.applications.getRecruiterApplication(req.auth.orgId!, id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Move an application to a new status' })
  @ApiParam({ name: 'id', description: 'JobApplication UUID' })
  @ApiResponse({ status: 200, type: ApplicationResponseDto })
  @ApiResponse({ status: 404, description: 'Application not found' })
  updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateApplicationStatusDto,
  ): Promise<ApplicationResponseDto> {
    return this.applications.updateApplicationStatus(
      req.auth.orgId!,
      req.auth.sub,
      id,
      dto,
    );
  }

  @Post(':id/stages/:stageId/assignments')
  @ApiOperation({ summary: 'Assign homework or a case study to a stage' })
  @ApiParam({ name: 'id', description: 'JobApplication UUID' })
  @ApiParam({ name: 'stageId', description: 'ApplicationStageInstance UUID' })
  @ApiResponse({ status: 201, type: ApplicationAssignmentResponseDto })
  @ApiResponse({ status: 404, description: 'Application or stage not found' })
  @ApiResponse({ status: 409, description: 'Application is closed' })
  createAssignment(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('stageId', new ParseUUIDPipe()) stageId: string,
    @Body() dto: CreateAssignmentDto,
  ): Promise<ApplicationAssignmentResponseDto> {
    return this.applications.createAssignment(
      req.auth.orgId!,
      req.auth.sub,
      id,
      stageId,
      dto,
    );
  }

  @Post(':id/stages/:stageId/notes')
  @ApiOperation({ summary: 'Add an internal recruiter note to a stage' })
  @ApiParam({ name: 'id', description: 'JobApplication UUID' })
  @ApiParam({ name: 'stageId', description: 'ApplicationStageInstance UUID' })
  @ApiResponse({ status: 201, type: ApplicationResponseDto })
  @ApiResponse({ status: 404, description: 'Application or stage not found' })
  createStageNote(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('stageId', new ParseUUIDPipe()) stageId: string,
    @Body() dto: CreateStageNoteDto,
  ): Promise<ApplicationResponseDto> {
    return this.applications.createStageNote(
      req.auth.orgId!,
      req.auth.sub,
      id,
      stageId,
      dto,
    );
  }

  @Patch('assignments/:assignmentId/deadline')
  @ApiOperation({ summary: 'Extend an assignment deadline' })
  @ApiParam({ name: 'assignmentId', description: 'ApplicationAssignment UUID' })
  @ApiResponse({ status: 200, type: ApplicationAssignmentResponseDto })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  extendDeadline(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', new ParseUUIDPipe()) assignmentId: string,
    @Body() dto: ExtendAssignmentDeadlineDto,
  ): Promise<ApplicationAssignmentResponseDto> {
    return this.applications.extendAssignmentDeadline(
      req.auth.orgId!,
      req.auth.sub,
      assignmentId,
      dto,
    );
  }

  @Post('assignments/:assignmentId/submissions/:submissionId/review')
  @ApiOperation({ summary: 'Review an assignment submission' })
  @ApiParam({ name: 'assignmentId', description: 'ApplicationAssignment UUID' })
  @ApiParam({
    name: 'submissionId',
    description: 'ApplicationAssignmentSubmission UUID',
  })
  @ApiResponse({ status: 201, type: AssignmentReviewResponseDto })
  @ApiResponse({ status: 403, description: 'Assigned to another reviewer' })
  @ApiResponse({
    status: 404,
    description: 'Assignment or submission not found',
  })
  reviewSubmission(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', new ParseUUIDPipe()) assignmentId: string,
    @Param('submissionId', new ParseUUIDPipe()) submissionId: string,
    @Body() dto: ReviewAssignmentSubmissionDto,
  ): Promise<AssignmentReviewResponseDto> {
    return this.applications.reviewAssignmentSubmission(
      req.auth.orgId!,
      req.auth.sub,
      assignmentId,
      submissionId,
      dto,
    );
  }

  @Get('submissions/:submissionId/file')
  @ApiOperation({ summary: 'Resolve an auth-gated assignment file URL' })
  @ApiParam({
    name: 'submissionId',
    description: 'ApplicationAssignmentSubmission UUID',
  })
  @ApiResponse({ status: 200, type: DownloadAssignmentFileResponseDto })
  @ApiResponse({ status: 404, description: 'Submission file not found' })
  getSubmissionFile(
    @Req() req: AuthenticatedRequest,
    @Param('submissionId', new ParseUUIDPipe()) submissionId: string,
  ): Promise<DownloadAssignmentFileResponseDto> {
    return this.applications.getSubmissionFileUrl(
      req.auth.orgId!,
      submissionId,
    );
  }
}
