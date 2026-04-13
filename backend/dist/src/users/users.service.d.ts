import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
export declare class UsersService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    create(dto: CreateUserDto): Promise<UserResponseDto>;
    findOne(id: string): Promise<UserResponseDto>;
    private toResponseDto;
}
