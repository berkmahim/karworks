import { ApiProperty } from '@nestjs/swagger';

/** Response for `GET /notifications/unread-count`. */
export class UnreadCountResponseDto {
  @ApiProperty({
    description: 'Number of unread notifications for the caller.',
  })
  unread: number;
}

/** Response for `POST /notifications/read-all`. */
export class MarkAllReadResponseDto {
  @ApiProperty({ description: 'How many notifications were flipped to read.' })
  updated: number;
}
