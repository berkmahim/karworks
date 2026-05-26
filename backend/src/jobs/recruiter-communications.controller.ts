import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { JobsService } from './jobs.service';
import {
  BulkInviteCandidatesDto,
  RecruiterCommunicationResponseDto,
  SendCandidateCommunicationDto,
} from './dto/recruiter-communication.dto';

@ApiTags('recruiter-communications')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/communications')
export class RecruiterCommunicationsController {
  constructor(private readonly jobs: JobsService) {}

  @Post()
  @ApiOperation({ summary: 'Send and record one recruiter communication' })
  @ApiResponse({ status: 201, type: RecruiterCommunicationResponseDto })
  send(
    @Req() req: AuthenticatedRequest,
    @Body() dto: SendCandidateCommunicationDto,
  ): Promise<RecruiterCommunicationResponseDto> {
    return this.jobs.sendCandidateCommunication(
      req.auth.orgId!,
      req.auth.sub,
      dto,
    );
  }

  @Post('bulk-invite')
  @ApiOperation({ summary: 'Bulk invite candidates to a job posting' })
  @ApiResponse({ status: 201, type: [RecruiterCommunicationResponseDto] })
  bulkInvite(
    @Req() req: AuthenticatedRequest,
    @Body() dto: BulkInviteCandidatesDto,
  ): Promise<RecruiterCommunicationResponseDto[]> {
    return this.jobs.bulkInviteCandidates(req.auth.orgId!, req.auth.sub, dto);
  }

  @Get('candidate/:id')
  @ApiOperation({ summary: 'List communication history for a candidate flow' })
  @ApiParam({ name: 'id', description: 'SequentialInterview UUID' })
  @ApiResponse({ status: 200, type: [RecruiterCommunicationResponseDto] })
  listForCandidate(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<RecruiterCommunicationResponseDto[]> {
    return this.jobs.listCandidateCommunications(req.auth.orgId!, id);
  }
}
