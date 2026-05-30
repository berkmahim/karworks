import {
  Body,
  Controller,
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
import {
  CreateInterviewScheduleDto,
  InterviewScheduleQueryDto,
  InterviewScheduleResponseDto,
  RescheduleInterviewScheduleDto,
} from './dto/interview-schedule.dto';
import { InterviewScheduleService } from './interview-schedule.service';

/**
 * Recruiter scheduling API. Every route is org-scoped, and calendar invites
 * are sent as ICS attachments through the email transport.
 */
@ApiTags('recruiter-schedules')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/schedules')
export class InterviewScheduleController {
  constructor(private readonly schedules: InterviewScheduleService) {}

  @Post()
  @ApiOperation({ summary: 'Schedule a candidate interview' })
  @ApiResponse({ status: 201, type: InterviewScheduleResponseDto })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateInterviewScheduleDto,
  ): Promise<InterviewScheduleResponseDto> {
    return this.schedules.create(req.auth.orgId!, req.auth.sub, dto);
  }

  @Get()
  @ApiOperation({ summary: "List the organization's interview schedules" })
  @ApiResponse({ status: 200, type: [InterviewScheduleResponseDto] })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: InterviewScheduleQueryDto,
  ): Promise<InterviewScheduleResponseDto[]> {
    return this.schedules.listForOrg(req.auth.orgId!, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single interview schedule' })
  @ApiParam({ name: 'id', description: 'InterviewSchedule UUID' })
  @ApiResponse({ status: 200, type: InterviewScheduleResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<InterviewScheduleResponseDto> {
    return this.schedules.findOneForOrg(id, req.auth.orgId!);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Reschedule a candidate interview' })
  @ApiParam({ name: 'id', description: 'InterviewSchedule UUID' })
  @ApiResponse({ status: 200, type: InterviewScheduleResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  reschedule(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RescheduleInterviewScheduleDto,
  ): Promise<InterviewScheduleResponseDto> {
    return this.schedules.reschedule(id, req.auth.orgId!, req.auth.sub, dto);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a candidate interview schedule' })
  @ApiParam({ name: 'id', description: 'InterviewSchedule UUID' })
  @ApiResponse({ status: 200, type: InterviewScheduleResponseDto })
  @ApiResponse({ status: 404, description: 'Not found in this organization' })
  cancel(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<InterviewScheduleResponseDto> {
    return this.schedules.cancel(id, req.auth.orgId!, req.auth.sub);
  }
}
