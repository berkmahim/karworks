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
import { AssessmentContentService } from './assessment-content.service';
import {
  AiUsageScenarioResponseDto,
  CreateAiUsageScenarioDto,
  CreateEnglishMcqQuestionDto,
  EnglishMcqQuestionAuthoringResponseDto,
  UpdateAiUsageScenarioDto,
  UpdateEnglishMcqQuestionDto,
} from './dto/assessment-content.dto';

/**
 * Recruiter-only authoring API for typed-assessment content. Curated platform
 * rows are read-only; all mutations are scoped to the caller's Clerk org.
 */
@ApiTags('recruiter-assessment-content')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/assessment-content')
export class AssessmentContentController {
  constructor(private readonly content: AssessmentContentService) {}

  @Post('ai-usage-scenarios')
  @ApiOperation({ summary: 'Create an organization AI-usage scenario' })
  @ApiResponse({ status: 201, type: AiUsageScenarioResponseDto })
  createAiUsageScenario(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateAiUsageScenarioDto,
  ): Promise<AiUsageScenarioResponseDto> {
    return this.content.createAiUsageScenario(
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }

  @Get('ai-usage-scenarios')
  @ApiOperation({
    summary: "List the organization's authored AI-usage scenarios",
  })
  @ApiResponse({ status: 200, type: [AiUsageScenarioResponseDto] })
  listAiUsageScenarios(
    @Req() req: AuthenticatedRequest,
  ): Promise<AiUsageScenarioResponseDto[]> {
    return this.content.listAiUsageScenarios(req.auth.orgId!);
  }

  @Patch('ai-usage-scenarios/:id')
  @ApiOperation({ summary: 'Update an organization AI-usage scenario' })
  @ApiParam({ name: 'id', description: 'AiUsageScenario UUID' })
  @ApiResponse({ status: 200, type: AiUsageScenarioResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  updateAiUsageScenario(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAiUsageScenarioDto,
  ): Promise<AiUsageScenarioResponseDto> {
    return this.content.updateAiUsageScenario(
      id,
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }

  @Delete('ai-usage-scenarios/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an organization AI-usage scenario' })
  @ApiParam({ name: 'id', description: 'AiUsageScenario UUID' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  async removeAiUsageScenario(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.content.removeAiUsageScenario(id, req.auth.orgId!, req.auth.sub);
  }

  @Post('english-mcq-questions')
  @ApiOperation({ summary: 'Create an organization English MCQ question' })
  @ApiResponse({ status: 201, type: EnglishMcqQuestionAuthoringResponseDto })
  createEnglishQuestion(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEnglishMcqQuestionDto,
  ): Promise<EnglishMcqQuestionAuthoringResponseDto> {
    return this.content.createEnglishMcqQuestion(
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }

  @Get('english-mcq-questions')
  @ApiOperation({
    summary: "List the organization's authored English questions",
  })
  @ApiResponse({ status: 200, type: [EnglishMcqQuestionAuthoringResponseDto] })
  listEnglishQuestions(
    @Req() req: AuthenticatedRequest,
  ): Promise<EnglishMcqQuestionAuthoringResponseDto[]> {
    return this.content.listEnglishMcqQuestions(req.auth.orgId!);
  }

  @Patch('english-mcq-questions/:id')
  @ApiOperation({ summary: 'Update an organization English MCQ question' })
  @ApiParam({ name: 'id', description: 'EnglishMcqQuestion UUID' })
  @ApiResponse({ status: 200, type: EnglishMcqQuestionAuthoringResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  updateEnglishQuestion(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEnglishMcqQuestionDto,
  ): Promise<EnglishMcqQuestionAuthoringResponseDto> {
    return this.content.updateEnglishMcqQuestion(
      id,
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }

  @Delete('english-mcq-questions/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an organization English MCQ question' })
  @ApiParam({ name: 'id', description: 'EnglishMcqQuestion UUID' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  async removeEnglishQuestion(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.content.removeEnglishMcqQuestion(
      id,
      req.auth.orgId!,
      req.auth.sub,
    );
  }
}
