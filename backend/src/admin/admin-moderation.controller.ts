import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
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
import { Throttle } from '@nestjs/throttler';
import { PlatformAdminRole } from '@prisma/client';
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AdminModerationService } from './admin-moderation.service';
import {
  FlaggedInterviewDto,
  ModerateInterviewDto,
  ModerationResultDto,
} from './dto/moderate-interview.dto';

@ApiTags('platform-admin-moderation')
@ApiBearerAuth('clerk-jwt')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/moderation')
export class AdminModerationController {
  constructor(private readonly moderation: AdminModerationService) {}

  @Get('interviews')
  @ApiOperation({ summary: 'List currently-flagged interviews' })
  @ApiResponse({ status: 200, type: [FlaggedInterviewDto] })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  listFlagged(): Promise<FlaggedInterviewDto[]> {
    return this.moderation.listFlagged();
  }

  @Patch('interviews/:id/flag')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Flag or unflag an interview for review' })
  @ApiParam({ name: 'id', description: 'Interview id' })
  @ApiResponse({ status: 200, type: ModerationResultDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  setFlag(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: ModerateInterviewDto,
  ): Promise<ModerationResultDto> {
    return this.moderation.setFlag(id, dto.flagged, dto.reason, req.auth.sub);
  }
}
