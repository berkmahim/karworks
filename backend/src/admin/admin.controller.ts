import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AdminService } from './admin.service';
import {
  AdminMeResponseDto,
  AdminOverviewResponseDto,
} from './dto/platform-admin.dto';

@ApiTags('platform-admin')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('me')
  @ApiOperation({ summary: 'Return the current platform-admin context' })
  @ApiResponse({ status: 200, type: AdminMeResponseDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  me(@Req() req: AuthenticatedRequest): AdminMeResponseDto {
    return this.admin.getMe(req.auth.sub, req.admin!);
  }

  @Get('overview')
  @ApiOperation({ summary: 'Return platform-wide admin overview metrics' })
  @ApiResponse({ status: 200, type: AdminOverviewResponseDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  overview(): Promise<AdminOverviewResponseDto> {
    return this.admin.overview();
  }
}
