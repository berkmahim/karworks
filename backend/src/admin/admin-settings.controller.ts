import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Put,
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
import { PlatformAdminRole } from '@prisma/client';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { AuditService } from '../audit/audit.service';
import { adminAuditActor, adminReferenceId } from './admin-actor';
import { PlatformSettingsService } from './platform-settings.service';
import {
  PlatformSettingViewDto,
  UpdateSettingDto,
} from './dto/admin-settings.dto';

/**
 * Runtime platform settings (feature flags). Any admin can read; only
 * SUPER_ADMIN can change them. Changes are audited and take effect immediately.
 */
@ApiTags('platform-admin-settings')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(
    private readonly settings: PlatformSettingsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List runtime platform settings + current values' })
  @ApiResponse({ status: 200, type: [PlatformSettingViewDto] })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(): Promise<PlatformSettingViewDto[]> {
    return this.settings.list();
  }

  @Put(':key')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Override a runtime platform setting' })
  @ApiParam({ name: 'key', example: 'visualAffectEnabled' })
  @ApiResponse({ status: 200, type: PlatformSettingViewDto })
  @ApiResponse({ status: 400, description: 'Unknown setting key' })
  @ApiResponse({ status: 403, description: 'SUPER_ADMIN role required' })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
  ): Promise<PlatformSettingViewDto> {
    if (!this.settings.isKnownKey(key)) {
      throw new BadRequestException(`Unknown setting key: ${key}`);
    }
    const view = await this.settings.set(
      key,
      dto.value,
      adminReferenceId(req.admin!),
    );
    void this.audit.record({
      clerkOrgId: 'platform',
      ...adminAuditActor(req.admin!),
      action: 'admin.settings.update',
      targetType: 'PlatformSetting',
      targetId: key,
      metadata: { value: dto.value },
    });
    return view;
  }
}
