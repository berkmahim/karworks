import {
  Body,
  Controller,
  Get,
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
import { PlatformAdminRole } from '@prisma/client';
import { AdminRoles } from '../common/guards/admin-roles.decorator';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import {
  CreateEnterpriseAccountDto,
  CreateEnterpriseActivityDto,
  CreateEnterpriseApprovalDto,
  CreateEnterpriseTaskDto,
  DecideEnterpriseApprovalDto,
  EnterpriseAccountDetailDto,
  EnterpriseAccountListResponseDto,
  EnterpriseAccountQueryDto,
  LinkEnterpriseOrgDto,
  UpdateEnterpriseAccountDto,
  UpdateEnterpriseTaskDto,
} from './dto/enterprise.dto';
import { EnterpriseService } from './enterprise.service';

@ApiTags('platform-admin-enterprise')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard, PlatformAdminGuard, AdminRolesGuard)
@Controller('admin/enterprise')
export class AdminEnterpriseController {
  constructor(private readonly enterprise: EnterpriseService) {}

  @Get()
  @ApiOperation({ summary: 'List enterprise accounts across the platform' })
  @ApiResponse({ status: 200, type: EnterpriseAccountListResponseDto })
  @ApiResponse({ status: 403, description: 'Caller is not a platform admin' })
  list(
    @Query() query: EnterpriseAccountQueryDto,
  ): Promise<EnterpriseAccountListResponseDto> {
    return this.enterprise.listAccounts(query);
  }

  @Post()
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN, PlatformAdminRole.SALES)
  @ApiOperation({ summary: 'Create an enterprise lead or account' })
  @ApiResponse({ status: 201, type: EnterpriseAccountDetailDto })
  @ApiResponse({ status: 403, description: 'SALES or SUPER_ADMIN required' })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateEnterpriseAccountDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.createAccount(req.admin!, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get enterprise account workflow detail' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 200, type: EnterpriseAccountDetailDto })
  @ApiResponse({ status: 404, description: 'Enterprise account not found' })
  detail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.getAccount(id);
  }

  @Patch(':id')
  @AdminRoles(
    PlatformAdminRole.SUPER_ADMIN,
    PlatformAdminRole.SALES,
    PlatformAdminRole.OPERATIONS,
  )
  @ApiOperation({ summary: 'Update enterprise account fields or lifecycle' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 200, type: EnterpriseAccountDetailDto })
  @ApiResponse({ status: 403, description: 'Insufficient enterprise role' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEnterpriseAccountDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.updateAccount(id, req.admin!, dto);
  }

  @Post(':id/tasks')
  @AdminRoles(
    PlatformAdminRole.SUPER_ADMIN,
    PlatformAdminRole.SALES,
    PlatformAdminRole.OPERATIONS,
  )
  @ApiOperation({ summary: 'Create an enterprise onboarding or sales task' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 201, type: EnterpriseAccountDetailDto })
  createTask(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateEnterpriseTaskDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.createTask(id, req.admin!, dto);
  }

  @Patch(':id/tasks/:taskId')
  @AdminRoles(
    PlatformAdminRole.SUPER_ADMIN,
    PlatformAdminRole.SALES,
    PlatformAdminRole.OPERATIONS,
  )
  @ApiOperation({ summary: 'Update an enterprise task' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiParam({ name: 'taskId', description: 'Enterprise task id' })
  @ApiResponse({ status: 200, type: EnterpriseAccountDetailDto })
  updateTask(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('taskId', new ParseUUIDPipe()) taskId: string,
    @Body() dto: UpdateEnterpriseTaskDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.updateTask(id, taskId, req.admin!, dto);
  }

  @Post(':id/approvals')
  @AdminRoles(
    PlatformAdminRole.SUPER_ADMIN,
    PlatformAdminRole.SALES,
    PlatformAdminRole.OPERATIONS,
  )
  @ApiOperation({ summary: 'Request an enterprise approval' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 201, type: EnterpriseAccountDetailDto })
  createApproval(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateEnterpriseApprovalDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.createApproval(id, req.admin!, dto);
  }

  @Patch(':id/approvals/:approvalId/decision')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN, PlatformAdminRole.OPERATIONS)
  @ApiOperation({
    summary: 'Approve, reject, or cancel an enterprise approval',
  })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiParam({ name: 'approvalId', description: 'Enterprise approval id' })
  @ApiResponse({ status: 200, type: EnterpriseAccountDetailDto })
  decideApproval(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('approvalId', new ParseUUIDPipe()) approvalId: string,
    @Body() dto: DecideEnterpriseApprovalDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.decideApproval(id, approvalId, req.admin!, dto);
  }

  @Post(':id/activities')
  @AdminRoles(
    PlatformAdminRole.SUPER_ADMIN,
    PlatformAdminRole.SALES,
    PlatformAdminRole.OPERATIONS,
    PlatformAdminRole.SUPPORT,
  )
  @ApiOperation({ summary: 'Add an enterprise account note' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 201, type: EnterpriseAccountDetailDto })
  addActivity(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateEnterpriseActivityDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.addActivity(id, req.admin!, dto);
  }

  @Post(':id/link-org')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN, PlatformAdminRole.OPERATIONS)
  @ApiOperation({
    summary: 'Link an enterprise account to a Clerk organization',
  })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 201, type: EnterpriseAccountDetailDto })
  linkOrg(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: LinkEnterpriseOrgDto,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.linkOrg(id, req.admin!, dto);
  }

  @Post(':id/apply-config')
  @AdminRoles(PlatformAdminRole.SUPER_ADMIN, PlatformAdminRole.OPERATIONS)
  @ApiOperation({ summary: 'Apply desired enterprise config to org settings' })
  @ApiParam({ name: 'id', description: 'Enterprise account id' })
  @ApiResponse({ status: 201, type: EnterpriseAccountDetailDto })
  applyConfig(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EnterpriseAccountDetailDto> {
    return this.enterprise.applyConfig(id, req.admin!);
  }
}
