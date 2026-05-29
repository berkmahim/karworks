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
import { QuestionBankService } from './question-bank.service';
import {
  CreateQuestionBankItemDto,
  QuestionBankItemResponseDto,
  QuestionBankQueryDto,
  UpdateQuestionBankItemDto,
} from './dto/question-bank.dto';

/**
 * Recruiter-only management of the org-scoped interview question bank. Every
 * route is gated by RecruiterGuard and scoped to the caller's organization.
 */
@ApiTags('recruiter-question-bank')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/question-bank')
export class QuestionBankController {
  constructor(private readonly questions: QuestionBankService) {}

  @Post()
  @ApiOperation({ summary: 'Add a question to the organization bank' })
  @ApiResponse({ status: 201, type: QuestionBankItemResponseDto })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateQuestionBankItemDto,
  ): Promise<QuestionBankItemResponseDto> {
    return this.questions.create(req.auth.orgId!, req.auth.sub, dto);
  }

  @Get()
  @ApiOperation({
    summary: "List the organization's question bank (optional stage + search)",
  })
  @ApiResponse({ status: 200, type: [QuestionBankItemResponseDto] })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: QuestionBankQueryDto,
  ): Promise<QuestionBankItemResponseDto[]> {
    return this.questions.findAllForOrg(req.auth.orgId!, query);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a question bank item' })
  @ApiParam({ name: 'id', description: 'QuestionBankItem UUID' })
  @ApiResponse({ status: 200, type: QuestionBankItemResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateQuestionBankItemDto,
  ): Promise<QuestionBankItemResponseDto> {
    return this.questions.update(id, req.auth.orgId!, req.auth.sub, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a question bank item' })
  @ApiParam({ name: 'id', description: 'QuestionBankItem UUID' })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.questions.remove(id, req.auth.orgId!, req.auth.sub);
  }
}
