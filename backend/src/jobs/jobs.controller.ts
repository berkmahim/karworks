import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { OrgAdminGuard } from '../common/guards/org-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JobsService } from './jobs.service';
import { CreateJobDto } from './dto/create-job.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { JobResponseDto } from './dto/job-response.dto';

/**
 * Recruiter-only job posting management. Every route is gated by
 * RecruiterGuard (RECRUITER role + active Clerk org) and scoped to the
 * caller's organization — no posting from another tenant is reachable here.
 */
@ApiTags('jobs')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a job posting in the active organization' })
  @ApiResponse({ status: 201, type: JobResponseDto })
  @ApiResponse({ status: 403, description: 'Not a recruiter / no active org' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateJobDto,
  ): Promise<JobResponseDto> {
    return this.jobs.create(req.auth.orgId!, req.auth.sub, dto);
  }

  @Get()
  @ApiOperation({
    summary: "List the organization's job postings (newest first)",
  })
  @ApiResponse({ status: 200, type: [JobResponseDto] })
  list(@Req() req: AuthenticatedRequest): Promise<JobResponseDto[]> {
    return this.jobs.findAllForOrg(req.auth.orgId!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single job posting' })
  @ApiParam({ name: 'id', description: 'JobPosting UUID' })
  @ApiResponse({ status: 200, type: JobResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<JobResponseDto> {
    return this.jobs.findOneForOrg(id, req.auth.orgId!);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a job posting (or toggle its status)' })
  @ApiParam({ name: 'id', description: 'JobPosting UUID' })
  @ApiResponse({ status: 200, type: JobResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateJobDto,
  ): Promise<JobResponseDto> {
    return this.jobs.update(id, req.auth.orgId!, dto);
  }

  @Delete(':id')
  @UseGuards(OrgAdminGuard)
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a job posting' })
  @ApiParam({ name: 'id', description: 'JobPosting UUID' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.jobs.remove(id, req.auth.orgId!);
  }
}
