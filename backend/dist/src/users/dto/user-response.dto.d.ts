import { UserRole } from '../../../generated/prisma';
export declare class UserResponseDto {
    id: string;
    email: string;
    role: UserRole;
    createdAt: Date;
    updatedAt: Date;
}
