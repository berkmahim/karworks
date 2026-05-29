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
import { ClerkAuthGuard } from '../common/guards/clerk-auth.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';
import { NotificationsService } from './notifications.service';
import { NotificationResponseDto } from './dto/notification-response.dto';
import { NotificationListQueryDto } from './dto/notification-list-query.dto';
import {
  MarkAllReadResponseDto,
  UnreadCountResponseDto,
} from './dto/notification-actions.dto';

/**
 * Candidate in-app notification center. Every route uses the authenticated
 * Clerk subject as the owner — there is no way to read or mutate another
 * user's notifications.
 */
@ApiTags('notifications')
@ApiBearerAuth('clerk-jwt')
@UseGuards(ClerkAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'List the caller notifications (newest first)',
    description:
      'Returns up to `limit` notifications. Pass `unreadOnly=true` to filter ' +
      'to unread items only.',
  })
  @ApiResponse({ status: 200, type: [NotificationResponseDto] })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: NotificationListQueryDto,
  ): Promise<NotificationResponseDto[]> {
    return this.notifications.list(req.auth.sub, {
      unreadOnly: query.unreadOnly,
      limit: query.limit,
    });
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Count the caller unread notifications',
    description: 'Powers the unread badge on the notification bell.',
  })
  @ApiResponse({ status: 200, type: UnreadCountResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  unreadCount(
    @Req() req: AuthenticatedRequest,
  ): Promise<UnreadCountResponseDto> {
    return this.notifications.unreadCount(req.auth.sub);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark one notification as read' })
  @ApiParam({ name: 'id', description: 'Notification UUID' })
  @ApiResponse({ status: 200, type: NotificationResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  @ApiResponse({ status: 404, description: 'Notification not found' })
  markRead(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<NotificationResponseDto> {
    return this.notifications.markRead(req.auth.sub, id);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark every unread notification as read' })
  @ApiResponse({ status: 201, type: MarkAllReadResponseDto })
  @ApiResponse({ status: 401, description: 'Invalid or missing Clerk token' })
  markAllRead(
    @Req() req: AuthenticatedRequest,
    // Body is unused but declared so clients can POST an empty object cleanly.
    @Body() _body: Record<string, never>,
  ): Promise<MarkAllReadResponseDto> {
    void _body;
    return this.notifications.markAllRead(req.auth.sub);
  }
}
