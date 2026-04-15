import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { UserRole } from '@prisma/client';

/**
 * DTO for updating a user's platform role during onboarding.
 * Only the role field is mutable via this endpoint.
 */
export class UpdateUserRoleDto {
  @ApiProperty({
    description: 'New platform role for the user',
    enum: UserRole,
    example: UserRole.CANDIDATE,
  })
  @IsEnum(UserRole)
  role: UserRole;
}
