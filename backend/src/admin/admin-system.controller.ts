import {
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
import { Throttle } from '@nestjs/throttler';
import { PlatformAdminRole } from '@prisma/client';
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AdminSystemService } from './admin-system.service';
import { RequeueResultDto, SystemHealthDto } from './dto/admin-system.dto';

@ApiTags('platform-admin-system')
@ApiBearerAuth('clerk-jwt')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/system')
export class AdminSystemController {
  constructor(private readonly system: AdminSystemService) {}

  @Get()
  @ApiOperation({
    summary: 'Evaluation pipeline health (queue depth, failures)',
  })
  @ApiResponse({ status: 200, type: SystemHealthDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  health(): Promise<SystemHealthDto> {
    return this.system.getSystemHealth();
  }

  @Post('evaluations/:interviewId/requeue')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Re-enqueue a failed interview evaluation' })
  @ApiParam({ name: 'interviewId', description: 'Interview id' })
  @ApiResponse({ status: 201, type: RequeueResultDto })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  @ApiResponse({ status: 404, description: 'Interview not found' })
  requeue(
    @Req() req: AuthenticatedRequest,
    @Param('interviewId', new ParseUUIDPipe()) interviewId: string,
  ): Promise<RequeueResultDto> {
    return this.system.requeueEvaluation(interviewId, req.auth.sub);
  }
}
