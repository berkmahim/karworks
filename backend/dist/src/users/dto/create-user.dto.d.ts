import { UserRole } from '../../../generated/prisma';
export declare class CreateUserDto {
    id: string;
    email: string;
    role: UserRole;
}
