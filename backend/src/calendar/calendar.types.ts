import { CalendarProvider, InterviewSchedule } from '@prisma/client';

export interface CalendarTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  tokenType?: string;
}

export interface CalendarBusySlot {
  start: string;
  end: string;
}

export interface CalendarEventInput {
  schedule: InterviewSchedule;
  summary: string;
  description: string;
}

export interface CalendarEventResult {
  eventId: string;
}

export interface CalendarExchangeResult {
  tokens: CalendarTokens;
  email: string | null;
  calendarId: string | null;
}

export interface CalendarProviderClient {
  provider: CalendarProvider;
  isConfigured(): boolean;
  getAuthUrl(state: string, redirectUri: string): string;
  exchangeCode(
    code: string,
    redirectUri: string,
  ): Promise<CalendarExchangeResult>;
  refreshIfNeeded(tokens: CalendarTokens): Promise<CalendarTokens>;
  upsertEvent(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    existingEventId: string | null;
    event: CalendarEventInput;
  }): Promise<CalendarEventResult>;
  deleteEvent(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    eventId: string;
  }): Promise<void>;
  getFreeBusy(input: {
    tokens: CalendarTokens;
    calendarId: string | null;
    from: Date;
    to: Date;
  }): Promise<CalendarBusySlot[]>;
}
