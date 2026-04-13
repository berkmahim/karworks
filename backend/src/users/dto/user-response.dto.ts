import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '../../../generated/prisma';

/**
 * DTO for all outbound user responses. Never exposes internal implementation
 * details — acts as the stable API contract for user data.
 */
export class UserResponseDto {
  @ApiProperty({
    description: "Clerk userId (platform primary key)",
    example: 'user_2abc123xyz',
  })
  id: string;

  @ApiProperty({
    description: 'Verified email address',
    example: 'candidate@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'Platform role',
    enum: UserRole,
    example: UserRole.CANDIDATE,
  })
  role: UserRole;

  @ApiProperty({
    description: 'ISO timestamp of account creation',
    example: '2026-04-13T10:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'ISO timestamp of last update',
    example: '2026-04-13T10:00:00.000Z',
  })
  updatedAt: Date;
}
