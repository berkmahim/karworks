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
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { JobTemplatesService } from './job-templates.service';
import {
  CreateJobTemplateDto,
  JobTemplateResponseDto,
  UpdateJobTemplateDto,
} from './dto/job-template.dto';

/**
 * Recruiter-only management of reusable job templates. Every route is gated by
 * RecruiterGuard (RECRUITER role + active Clerk org) and scoped to the caller's
 * organization.
 */
@ApiTags('recruiter-job-templates')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/job-templates')
export class JobTemplatesController {
  constructor(private readonly templates: JobTemplatesService) {}

  @Post()
  @ApiOperation({ summary: 'Create a job template in the active organization' })
  @ApiResponse({ status: 201, type: JobTemplateResponseDto })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateJobTemplateDto,
  ): Promise<JobTemplateResponseDto> {
    return this.templates.create(req.auth.orgId!, req.auth.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: "List the organization's job templates" })
  @ApiResponse({ status: 200, type: [JobTemplateResponseDto] })
  list(@Req() req: AuthenticatedRequest): Promise<JobTemplateResponseDto[]> {
    return this.templates.findAllForOrg(req.auth.orgId!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single job template' })
  @ApiParam({ name: 'id', description: 'JobTemplate UUID' })
  @ApiResponse({ status: 200, type: JobTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<JobTemplateResponseDto> {
    return this.templates.findOneForOrg(id, req.auth.orgId!);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a job template' })
  @ApiParam({ name: 'id', description: 'JobTemplate UUID' })
  @ApiResponse({ status: 200, type: JobTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateJobTemplateDto,
  ): Promise<JobTemplateResponseDto> {
    return this.templates.update(id, req.auth.orgId!, req.auth.sub, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a job template' })
  @ApiParam({ name: 'id', description: 'JobTemplate UUID' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.templates.remove(id, req.auth.orgId!, req.auth.sub);
  }
}
