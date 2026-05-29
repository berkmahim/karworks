import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationType } from '@prisma/client';

/**
 * One in-app notification as returned to the candidate notification center.
 * Response-only — never accepted as input — so it carries Swagger docs but no
 * class-validator decorators.
 */
export class NotificationResponseDto {
  @ApiProperty({ description: 'Notification UUID.' })
  id: string;

  @ApiProperty({
    enum: NotificationType,
    description: 'Drives the icon/colour the frontend renders.',
  })
  type: NotificationType;

  @ApiProperty({
    description: 'Short headline, e.g. "Your scorecard is ready".',
  })
  title: string;

  @ApiProperty({ description: 'One-line supporting detail.' })
  body: string;

  @ApiPropertyOptional({
    description: 'In-app relative path the bell deep-links to on click.',
    nullable: true,
  })
  link: string | null;

  @ApiProperty({
    description: 'True once the candidate has opened or dismissed the item.',
  })
  read: boolean;

  @ApiProperty({ description: 'ISO timestamp the notification was created.' })
  createdAt: string;
}
