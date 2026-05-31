import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  CalendarConnection,
  CalendarProvider,
  InterviewSchedule,
} from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  decryptCredential,
  encryptCredential,
} from '../common/crypto/credential-cipher';
import { PrismaService } from '../prisma/prisma.service';
import { createCalendarAdapter } from './adapters/calendar-adapter.factory';
import { CalendarProviderClient, CalendarTokens } from './calendar.types';
import {
  CalendarConnectionResponseDto,
  CalendarFreeBusyResponseDto,
} from './dto/calendar.dto';

interface CalendarState {
  clerkOrgId: string;
  clerkUserId: string;
  provider: CalendarProvider;
  issuedAt: number;
}

interface CalendarMirrorResult {
  provider: CalendarProvider;
  eventId: string | null;
}

/**
 * Stores recruiter calendar OAuth connections and mirrors scheduled
 * interviews to Google/Microsoft calendars when a recruiter has connected one.
 */
@Injectable()
export class CalendarConnectionService {
  private readonly logger = new Logger(CalendarConnectionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  getConnectUrl(input: {
    clerkOrgId: string;
    clerkUserId: string;
    provider: CalendarProvider;
  }): string {
    const adapter = this.adapter(input.provider);
    if (!adapter.isConfigured()) {
      throw new BadRequestException(
        `${input.provider} calendar OAuth is not configured`,
      );
    }
    return adapter.getAuthUrl(
      this.signState({
        clerkOrgId: input.clerkOrgId,
        clerkUserId: input.clerkUserId,
        provider: input.provider,
        issuedAt: Date.now(),
      }),
      this.redirectUri(input.provider),
    );
  }

  async handleCallback(input: {
    provider: CalendarProvider;
    code: string;
    state: string;
  }): Promise<{ redirectUrl: string }> {
    const state = this.verifyState(input.state);
    if (state.provider !== input.provider) {
      throw new BadRequestException('Calendar provider/state mismatch');
    }
    const adapter = this.adapter(input.provider);
    const exchange = await adapter.exchangeCode(
      input.code,
      this.redirectUri(input.provider),
    );
    const row = await this.prisma.calendarConnection.upsert({
      where: {
        clerkUserId_provider: {
          clerkUserId: state.clerkUserId,
          provider: state.provider,
        },
      },
      create: {
        clerkOrgId: state.clerkOrgId,
        clerkUserId: state.clerkUserId,
        provider: state.provider,
        encryptedTokens: this.encryptTokens(exchange.tokens),
        calendarId: exchange.calendarId,
        email: exchange.email,
      },
      update: {
        clerkOrgId: state.clerkOrgId,
        encryptedTokens: this.encryptTokens(exchange.tokens),
        calendarId: exchange.calendarId,
        email: exchange.email,
      },
    });
    void this.audit.record({
      clerkOrgId: state.clerkOrgId,
      actorUserId: state.clerkUserId,
      action: 'calendar.connection.upsert',
      targetType: 'CalendarConnection',
      targetId: row.id,
      metadata: { provider: state.provider },
    });
    return {
      redirectUrl: `${process.env.FRONTEND_URL ?? 'http://localhost:3001'}/recruiter/settings?calendar=connected`,
    };
  }

  async listConnections(
    clerkOrgId: string,
    clerkUserId: string,
  ): Promise<CalendarConnectionResponseDto[]> {
    const rows = await this.prisma.calendarConnection.findMany({
      where: { clerkOrgId, clerkUserId },
    });
    return Object.values(CalendarProvider).map((provider) => {
      const row = rows.find((item) => item.provider === provider);
      return {
        provider,
        connected: Boolean(row),
        email: row?.email ?? null,
        calendarId: row?.calendarId ?? null,
        updatedAt: row?.updatedAt ?? null,
      };
    });
  }

  async disconnect(
    clerkOrgId: string,
    clerkUserId: string,
    provider: CalendarProvider,
  ): Promise<void> {
    await this.prisma.calendarConnection.deleteMany({
      where: { clerkOrgId, clerkUserId, provider },
    });
    void this.audit.record({
      clerkOrgId,
      actorUserId: clerkUserId,
      action: 'calendar.connection.delete',
      targetType: 'CalendarConnection',
      targetId: `${clerkUserId}:${provider}`,
      metadata: { provider },
    });
  }

  async getFreeBusy(input: {
    clerkOrgId: string;
    clerkUserId: string;
    provider?: CalendarProvider;
    from: Date;
    to: Date;
  }): Promise<CalendarFreeBusyResponseDto> {
    const connection = await this.getConnectionOrThrow(
      input.clerkOrgId,
      input.clerkUserId,
      input.provider,
    );
    const adapter = this.adapter(connection.provider);
    const tokens = await this.refreshTokensIfNeeded(connection, adapter);
    const busy = await adapter.getFreeBusy({
      tokens,
      calendarId: connection.calendarId,
      from: input.from,
      to: input.to,
    });
    return { provider: connection.provider, busy };
  }

  async mirrorSchedule(input: {
    clerkOrgId: string;
    actorUserId: string;
    schedule: InterviewSchedule;
    action: 'upsert' | 'delete';
    summary: string;
    description: string;
  }): Promise<CalendarMirrorResult | null> {
    const connection = await this.findConnection(
      input.clerkOrgId,
      input.actorUserId,
      input.schedule.calendarProvider ?? undefined,
    );
    if (!connection) return null;

    try {
      const adapter = this.adapter(connection.provider);
      const tokens = await this.refreshTokensIfNeeded(connection, adapter);
      if (input.action === 'delete') {
        if (input.schedule.calendarEventId) {
          await adapter.deleteEvent({
            tokens,
            calendarId: connection.calendarId,
            eventId: input.schedule.calendarEventId,
          });
        }
        return {
          provider: connection.provider,
          eventId: input.schedule.calendarEventId,
        };
      }
      const result = await adapter.upsertEvent({
        tokens,
        calendarId: connection.calendarId,
        existingEventId: input.schedule.calendarEventId,
        event: {
          schedule: input.schedule,
          summary: input.summary,
          description: input.description,
        },
      });
      return { provider: connection.provider, eventId: result.eventId };
    } catch (error) {
      this.logger.warn(
        `Calendar mirror failed for schedule ${input.schedule.id}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  private async getConnectionOrThrow(
    clerkOrgId: string,
    clerkUserId: string,
    provider?: CalendarProvider,
  ): Promise<CalendarConnection> {
    const connection = await this.findConnection(
      clerkOrgId,
      clerkUserId,
      provider,
    );
    if (!connection)
      throw new NotFoundException('Calendar connection not found');
    return connection;
  }

  private async findConnection(
    clerkOrgId: string,
    clerkUserId: string,
    provider?: CalendarProvider,
  ): Promise<CalendarConnection | null> {
    if (provider) {
      return this.prisma.calendarConnection.findFirst({
        where: { clerkOrgId, clerkUserId, provider },
      });
    }
    return this.prisma.calendarConnection.findFirst({
      where: { clerkOrgId, clerkUserId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private async refreshTokensIfNeeded(
    connection: CalendarConnection,
    adapter: CalendarProviderClient,
  ): Promise<CalendarTokens> {
    const tokens = this.decryptTokens(connection.encryptedTokens);
    const refreshed = await adapter.refreshIfNeeded(tokens);
    if (JSON.stringify(refreshed) !== JSON.stringify(tokens)) {
      await this.prisma.calendarConnection.update({
        where: { id: connection.id },
        data: { encryptedTokens: this.encryptTokens(refreshed) },
      });
    }
    return refreshed;
  }

  private adapter(provider: CalendarProvider): CalendarProviderClient {
    return createCalendarAdapter(provider);
  }

  private redirectUri(provider: CalendarProvider): string {
    const base =
      process.env.CALENDAR_OAUTH_REDIRECT_BASE ??
      process.env.BACKEND_URL ??
      'http://localhost:3000';
    return `${base.replace(/\/$/, '')}/recruiter/calendar/callback/${provider}`;
  }

  private encryptTokens(tokens: CalendarTokens): string {
    return encryptCredential(JSON.stringify(tokens));
  }

  private decryptTokens(payload: string): CalendarTokens {
    const parsed = JSON.parse(decryptCredential(payload)) as unknown;
    if (!this.isTokenSet(parsed)) {
      throw new Error('Stored calendar token payload is malformed');
    }
    return parsed;
  }

  private isTokenSet(value: unknown): value is CalendarTokens {
    return (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      typeof (value as { accessToken?: unknown }).accessToken === 'string'
    );
  }

  private signState(state: CalendarState): string {
    const body = Buffer.from(JSON.stringify(state)).toString('base64url');
    const signature = this.sign(body);
    return `${body}.${signature}`;
  }

  private verifyState(payload: string): CalendarState {
    const [body, signature] = payload.split('.');
    if (!body || !signature)
      throw new BadRequestException('Invalid calendar state');
    const expected = this.sign(body);
    const signatureBuffer = Buffer.from(signature, 'base64url');
    const expectedBuffer = Buffer.from(expected, 'base64url');
    if (signatureBuffer.length !== expectedBuffer.length) {
      throw new BadRequestException('Invalid calendar state signature');
    }
    if (!timingSafeEqual(signatureBuffer, expectedBuffer)) {
      throw new BadRequestException('Invalid calendar state signature');
    }
    const parsed = JSON.parse(
      Buffer.from(body, 'base64url').toString('utf8'),
    ) as unknown;
    if (!this.isState(parsed))
      throw new BadRequestException('Invalid calendar state');
    if (Date.now() - parsed.issuedAt > 15 * 60_000) {
      throw new BadRequestException('Expired calendar state');
    }
    return parsed;
  }

  private sign(body: string): string {
    const secret =
      process.env.CALENDAR_STATE_SECRET ??
      process.env.CLERK_SECRET_KEY ??
      process.env.ATS_CREDENTIAL_KEY ??
      'dev-calendar-state-secret';
    return createHmac('sha256', secret).update(body).digest('base64url');
  }

  private isState(value: unknown): value is CalendarState {
    return (
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      typeof (value as { clerkOrgId?: unknown }).clerkOrgId === 'string' &&
      typeof (value as { clerkUserId?: unknown }).clerkUserId === 'string' &&
      Object.values(CalendarProvider).includes(
        (value as { provider?: CalendarProvider }).provider as CalendarProvider,
      ) &&
      typeof (value as { issuedAt?: unknown }).issuedAt === 'number'
    );
  }
}
