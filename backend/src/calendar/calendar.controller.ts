import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Query,
  Redirect,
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
import { CalendarProvider } from '@prisma/client';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { RecruiterGuard } from '../common/guards/recruiter.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { CalendarConnectionService } from './calendar-connection.service';
import {
  CalendarCallbackQueryDto,
  CalendarConnectResponseDto,
  CalendarConnectionResponseDto,
  CalendarFreeBusyQueryDto,
  CalendarFreeBusyResponseDto,
} from './dto/calendar.dto';

function parseProvider(provider: string): CalendarProvider {
  const normalized = provider.toUpperCase();
  if (
    !Object.values(CalendarProvider).includes(normalized as CalendarProvider)
  ) {
    throw new BadRequestException(`Unsupported calendar provider: ${provider}`);
  }
  return normalized as CalendarProvider;
}

@ApiTags('recruiter-calendar')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, RecruiterGuard)
@Controller('recruiter/calendar')
export class CalendarController {
  constructor(private readonly calendars: CalendarConnectionService) {}

  @Get('connect/:provider')
  @ApiOperation({ summary: 'Create a provider OAuth consent URL' })
  @ApiParam({ name: 'provider', enum: CalendarProvider })
  @ApiResponse({ status: 200, type: CalendarConnectResponseDto })
  connect(
    @Req() req: AuthenticatedRequest,
    @Param('provider') provider: string,
  ): CalendarConnectResponseDto {
    const url = this.calendars.getConnectUrl({
      clerkOrgId: req.auth.orgId!,
      clerkUserId: req.auth.sub,
      provider: parseProvider(provider),
    });
    return { url };
  }

  @Get('connections')
  @ApiOperation({
    summary: 'List connected calendars for the active recruiter',
  })
  @ApiResponse({ status: 200, type: [CalendarConnectionResponseDto] })
  listConnections(
    @Req() req: AuthenticatedRequest,
  ): Promise<CalendarConnectionResponseDto[]> {
    return this.calendars.listConnections(req.auth.orgId!, req.auth.sub);
  }

  @Get('free-busy')
  @ApiOperation({ summary: 'Read busy slots from the connected calendar' })
  @ApiResponse({ status: 200, type: CalendarFreeBusyResponseDto })
  freeBusy(
    @Req() req: AuthenticatedRequest,
    @Query() query: CalendarFreeBusyQueryDto,
  ): Promise<CalendarFreeBusyResponseDto> {
    return this.calendars.getFreeBusy({
      clerkOrgId: req.auth.orgId!,
      clerkUserId: req.auth.sub,
      provider: query.provider,
      from: new Date(query.from),
      to: new Date(query.to),
    });
  }

  @Delete(':provider')
  @ApiOperation({ summary: 'Disconnect a calendar provider' })
  @ApiParam({ name: 'provider', enum: CalendarProvider })
  @ApiResponse({ status: 200, description: 'Disconnected' })
  async disconnect(
    @Req() req: AuthenticatedRequest,
    @Param('provider') provider: string,
  ): Promise<{ disconnected: true }> {
    await this.calendars.disconnect(
      req.auth.orgId!,
      req.auth.sub,
      parseProvider(provider),
    );
    return { disconnected: true };
  }
}

@ApiTags('recruiter-calendar')
@Controller('recruiter/calendar/callback')
export class CalendarCallbackController {
  constructor(private readonly calendars: CalendarConnectionService) {}

  @Get(':provider')
  @Redirect()
  @ApiOperation({ summary: 'OAuth callback for calendar providers' })
  @ApiParam({ name: 'provider', enum: CalendarProvider })
  async callback(
    @Param('provider') provider: string,
    @Query() query: CalendarCallbackQueryDto,
  ): Promise<{ url: string }> {
    const result = await this.calendars.handleCallback({
      provider: parseProvider(provider),
      code: query.code,
      state: query.state,
    });
    return { url: result.redirectUrl };
  }
}
