import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: {
    clerkOrgId: string;
    actorUserId: string;
    action: string;
    targetType: string;
    targetId: string;
    metadata?: Prisma.InputJsonValue;
  }): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          clerkOrgId: input.clerkOrgId,
          actorUserId: input.actorUserId,
          action: input.action,
          targetType: input.targetType,
          targetId: input.targetId,
          metadata: input.metadata ?? Prisma.JsonNull,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Audit write failed for ${input.action}/${input.targetId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async list(clerkOrgId: string) {
    return this.prisma.auditLog.findMany({
      where: { clerkOrgId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
