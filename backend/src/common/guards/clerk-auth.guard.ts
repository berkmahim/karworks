import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { verifyToken } from '@clerk/backend';
import { Request } from 'express';

/**
 * ClerkAuthGuard validates the Bearer JWT on every protected route.
 *
 * It uses the Clerk Backend SDK `verifyToken` helper to verify the session
 * token, then attaches the decoded payload to `request.auth` so downstream
 * controllers/services can read `userId` and `sessionId` without re-verifying.
 *
 * Usage:
 *   @UseGuards(ClerkAuthGuard)
 *   @Get('me')
 *   getProfile(@Req() req: AuthenticatedRequest) { ... }
 */
@Injectable()
export class ClerkAuthGuard implements CanActivate {
  private readonly logger = new Logger(ClerkAuthGuard.name);

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);

    if (!token) {
      throw new UnauthorizedException('No Bearer token provided');
    }

    try {
      const payload = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
      });
      // Normalize Clerk's organization claims. Clerk has shipped two shapes:
      // the legacy flat claims (`org_id` / `org_role`) and the newer compact
      // `o` object (`{ id, rol, slg }`). Read both so the guard keeps working
      // across token-template versions.
      const p = payload as Record<string, unknown> & {
        o?: { id?: string; rol?: string };
      };
      const orgId =
        (p.org_id as string | undefined) ?? p.o?.id ?? undefined;
      const orgRole =
        (p.org_role as string | undefined) ?? p.o?.rol ?? undefined;

      // Attach decoded auth context to the request for downstream use
      (request as Request & { auth: Record<string, unknown> }).auth = {
        ...payload,
        orgId,
        orgRole,
      };
      return true;
    } catch (error) {
      this.logger.error('Clerk token verification failed', error);
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  private extractBearerToken(request: Request): string | null {
    const authHeader = request.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.slice(7); // strip "Bearer "
  }
}
