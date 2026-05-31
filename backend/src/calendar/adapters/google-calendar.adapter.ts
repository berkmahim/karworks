import { CalendarProvider } from '@prisma/client';
import {
  CalendarBusySlot,
  CalendarExchangeResult,
  CalendarProviderClient,
  CalendarTokens,
} from '../calendar.types';
import type {
  CalendarEventInput,
  CalendarEventResult,
} from '../calendar.types';

interface GoogleTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
}

interface GoogleCalendarResponse {
  id?: string;
  summary?: string;
}

interface GoogleFreeBusyResponse {
  calendars?: Record<string, { busy?: CalendarBusySlot[] }>;
}

export class GoogleCalendarAdapter implements CalendarProviderClient {
  provider = CalendarProvider.GOOGLE;

  isConfigured(): boolean {
    return Boolean(
      process.env.GOOGLE_OAUTH_CLIENT_ID &&
      process.env.GOOGLE_OAUTH_CLIENT_SECRET,
    );
  }

  getAuthUrl(state: string, redirectUri: string): string {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',
      redirect_uri: redirectUri,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      state,
      scope: [
        'openid',
        'email',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/calendar.freebusy',
      ].join(' '),
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  async exchangeCode(
    code: string,
    redirectUri: string,
  ): Promise<CalendarExchangeResult> {
    const tokens = await this.tokenRequest({
      code,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });
    const email = await this.fetchEmail(tokens.accessToken);
    return { tokens, email, calendarId: 'primary' };
  }

  async refreshIfNeeded(tokens: CalendarTokens): Promise<CalendarTokens> {
    if (!tokens.expiresAt || tokens.expiresAt - Date.now() > 60_000) {
      return tokens;
    }
    if (!tokens.refreshToken) return tokens;
    const refreshed = await this.tokenRequest({
      refresh_token: tokens.refreshToken,
      grant_type: 'refresh_token',
    });
    return {
      ...tokens,
      ...refreshed,
      refreshToken: refreshed.refreshToken ?? tokens.refreshToken,
    };
  }

  async upsertEvent(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    existingEventId: string | null;
    event: CalendarEventInput;
  }): Promise<CalendarEventResult> {
    const calendarId = encodeURIComponent(input.calendarId ?? 'primary');
    const event = this.toGoogleEvent(input.event);
    const url = input.existingEventId
      ? `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(input.existingEventId)}`
      : `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`;
    const response = await fetch(url, {
      method: input.existingEventId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${input.tokens.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    });
    if (!response.ok) {
      throw new Error(
        `Google Calendar event upsert failed (${response.status})`,
      );
    }
    const json = (await response.json()) as GoogleCalendarResponse;
    return {
      eventId: json.id ?? input.existingEventId ?? input.event.schedule.id,
    };
  }

  async deleteEvent(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    eventId: string;
  }): Promise<void> {
    const calendarId = encodeURIComponent(input.calendarId ?? 'primary');
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(input.eventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${input.tokens.accessToken}` },
      },
    );
    if (!response.ok && response.status !== 404 && response.status !== 410) {
      throw new Error(
        `Google Calendar event delete failed (${response.status})`,
      );
    }
  }

  async getFreeBusy(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    from: Date;
    to: Date;
  }): Promise<CalendarBusySlot[]> {
    const response = await fetch(
      'https://www.googleapis.com/calendar/v3/freeBusy',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.tokens.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          timeMin: input.from.toISOString(),
          timeMax: input.to.toISOString(),
          items: [{ id: input.calendarId ?? 'primary' }],
        }),
      },
    );
    if (!response.ok) {
      throw new Error(`Google free/busy failed (${response.status})`);
    }
    const json = (await response.json()) as GoogleFreeBusyResponse;
    return json.calendars?.[input.calendarId ?? 'primary']?.busy ?? [];
  }

  private async tokenRequest(
    params: Record<string, string>,
  ): Promise<CalendarTokens> {
    const body = new URLSearchParams({
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',
      ...params,
    });
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!response.ok) {
      throw new Error(
        `Google OAuth token exchange failed (${response.status})`,
      );
    }
    const json = (await response.json()) as GoogleTokenResponse;
    if (!json.access_token)
      throw new Error('Google OAuth returned no access token');
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: json.expires_in
        ? Date.now() + json.expires_in * 1000
        : undefined,
      tokenType: json.token_type,
    };
  }

  private async fetchEmail(accessToken: string): Promise<string | null> {
    const response = await fetch(
      'https://www.googleapis.com/oauth2/v2/userinfo',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (!response.ok) return null;
    const json = (await response.json()) as { email?: string };
    return json.email ?? null;
  }

  private toGoogleEvent(input: CalendarEventInput) {
    const { schedule } = input;
    return {
      summary: input.summary,
      description: input.description,
      start: {
        dateTime: schedule.scheduledStart.toISOString(),
        timeZone: schedule.timezone,
      },
      end: {
        dateTime: schedule.scheduledEnd.toISOString(),
        timeZone: schedule.timezone,
      },
      location: schedule.meetingUrl ?? schedule.location ?? undefined,
      attendees: [{ email: schedule.candidateEmail }],
    };
  }
}
