import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsString } from 'class-validator';
import { UserRole } from '../../../generated/prisma';

/**
 * DTO for registering a new user after Clerk authentication.
 * The `id` is the Clerk userId passed from the authenticated request.
 */
export class CreateUserDto {
  @ApiProperty({
    description: "Clerk's userId — becomes the primary key in our database",
    example: 'user_2abc123xyz',
  })
  @IsString()
  id: string;

  @ApiProperty({
    description: 'Verified email address from Clerk',
    example: 'candidate@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Platform role for the user',
    enum: UserRole,
    example: UserRole.CANDIDATE,
  })
  @IsEnum(UserRole)
  role: UserRole;
}
