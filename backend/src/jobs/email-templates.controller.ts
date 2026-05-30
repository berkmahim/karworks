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
import {
  CreateEmailTemplateDto,
  EmailTemplateResponseDto,
  UpdateEmailTemplateDto,
} from './dto/email-template.dto';
import { EmailTemplatesService } from './email-templates.service';

/**
 * Recruiter-only management API for reusable candidate-email templates. Routes
 * are scoped to the caller's active Clerk organization.
 */
@ApiTags('recruiter-email-templates')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/email-templates')
export class EmailTemplatesController {
  constructor(private readonly templates: EmailTemplatesService) {}

  @Post()
  @ApiOperation({
    summary: 'Create an email template in the active organization',
  })
  @ApiResponse({ status: 201, type: EmailTemplateResponseDto })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEmailTemplateDto,
  ): Promise<EmailTemplateResponseDto> {
    return this.templates.create(req.auth.orgId!, req.auth.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: "List the organization's email templates" })
  @ApiResponse({ status: 200, type: [EmailTemplateResponseDto] })
  list(@Req() req: AuthenticatedRequest): Promise<EmailTemplateResponseDto[]> {
    return this.templates.findAllForOrg(req.auth.orgId!);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single email template' })
  @ApiParam({ name: 'id', description: 'EmailTemplate UUID' })
  @ApiResponse({ status: 200, type: EmailTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EmailTemplateResponseDto> {
    return this.templates.findOneForOrg(id, req.auth.orgId!);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an email template' })
  @ApiParam({ name: 'id', description: 'EmailTemplate UUID' })
  @ApiResponse({ status: 200, type: EmailTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEmailTemplateDto,
  ): Promise<EmailTemplateResponseDto> {
    return this.templates.update(id, req.auth.orgId!, req.auth.sub, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an email template' })
  @ApiParam({ name: 'id', description: 'EmailTemplate UUID' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.templates.remove(id, req.auth.orgId!, req.auth.sub);
  }
}
