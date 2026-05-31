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

interface MicrosoftTokenResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
}

interface MicrosoftMeResponse {
  mail?: string | null;
  userPrincipalName?: string | null;
}

interface MicrosoftEventResponse {
  id?: string;
}

interface MicrosoftScheduleResponse {
  value?: Array<{
    scheduleItems?: Array<{
      start?: { dateTime?: string };
      end?: { dateTime?: string };
    }>;
  }>;
}

export class MicrosoftCalendarAdapter implements CalendarProviderClient {
  provider = CalendarProvider.MICROSOFT;

  isConfigured(): boolean {
    return Boolean(
      process.env.MICROSOFT_OAUTH_CLIENT_ID &&
      process.env.MICROSOFT_OAUTH_CLIENT_SECRET,
    );
  }

  getAuthUrl(state: string, redirectUri: string): string {
    const tenant = process.env.MICROSOFT_OAUTH_TENANT ?? 'common';
    const params = new URLSearchParams({
      client_id: process.env.MICROSOFT_OAUTH_CLIENT_ID ?? '',
      redirect_uri: redirectUri,
      response_type: 'code',
      response_mode: 'query',
      state,
      scope: ['offline_access', 'User.Read', 'Calendars.ReadWrite'].join(' '),
    });
    return `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params.toString()}`;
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
    return { tokens, email, calendarId: null };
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
    const url = input.existingEventId
      ? `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(input.existingEventId)}`
      : 'https://graph.microsoft.com/v1.0/me/events';
    const response = await fetch(url, {
      method: input.existingEventId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${input.tokens.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(this.toMicrosoftEvent(input.event)),
    });
    if (!response.ok) {
      throw new Error(
        `Microsoft Calendar event upsert failed (${response.status})`,
      );
    }
    if (input.existingEventId) return { eventId: input.existingEventId };
    const json = (await response.json()) as MicrosoftEventResponse;
    return { eventId: json.id ?? input.event.schedule.id };
  }

  async deleteEvent(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    eventId: string;
  }): Promise<void> {
    const response = await fetch(
      `https://graph.microsoft.com/v1.0/me/events/${encodeURIComponent(input.eventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${input.tokens.accessToken}` },
      },
    );
    if (!response.ok && response.status !== 404) {
      throw new Error(
        `Microsoft Calendar event delete failed (${response.status})`,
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
      'https://graph.microsoft.com/v1.0/me/calendar/getSchedule',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.tokens.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          schedules: ['me'],
          startTime: {
            dateTime: input.from.toISOString(),
            timeZone: 'UTC',
          },
          endTime: {
            dateTime: input.to.toISOString(),
            timeZone: 'UTC',
          },
          availabilityViewInterval: 30,
        }),
      },
    );
    if (!response.ok) {
      throw new Error(`Microsoft free/busy failed (${response.status})`);
    }
    const json = (await response.json()) as MicrosoftScheduleResponse;
    return (
      json.value?.[0]?.scheduleItems
        ?.map((item) => ({
          start: item.start?.dateTime ?? '',
          end: item.end?.dateTime ?? '',
        }))
        .filter((slot) => slot.start && slot.end) ?? []
    );
  }

  private async tokenRequest(
    params: Record<string, string>,
  ): Promise<CalendarTokens> {
    const tenant = process.env.MICROSOFT_OAUTH_TENANT ?? 'common';
    const body = new URLSearchParams({
      client_id: process.env.MICROSOFT_OAUTH_CLIENT_ID ?? '',
      client_secret: process.env.MICROSOFT_OAUTH_CLIENT_SECRET ?? '',
      ...params,
    });
    const response = await fetch(
      `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      },
    );
    if (!response.ok) {
      throw new Error(
        `Microsoft OAuth token exchange failed (${response.status})`,
      );
    }
    const json = (await response.json()) as MicrosoftTokenResponse;
    if (!json.access_token) {
      throw new Error('Microsoft OAuth returned no access token');
    }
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
    const response = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return null;
    const json = (await response.json()) as MicrosoftMeResponse;
    return json.mail ?? json.userPrincipalName ?? null;
  }

  private toMicrosoftEvent(input: CalendarEventInput) {
    const { schedule } = input;
    return {
      subject: input.summary,
      body: { contentType: 'text', content: input.description },
      start: {
        dateTime: schedule.scheduledStart.toISOString(),
        timeZone: schedule.timezone,
      },
      end: {
        dateTime: schedule.scheduledEnd.toISOString(),
        timeZone: schedule.timezone,
      },
      location: {
        displayName:
          schedule.meetingUrl ?? schedule.location ?? 'Karworks interview',
      },
      attendees: [
        {
          emailAddress: {
            address: schedule.candidateEmail,
            name: schedule.candidateEmail,
          },
          type: 'required',
        },
      ],
    };
  }
}
