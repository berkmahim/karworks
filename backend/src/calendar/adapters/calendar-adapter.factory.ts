import { CalendarProvider } from '@prisma/client';
import { CalendarProviderClient } from '../calendar.types';
import { GoogleCalendarAdapter } from './google-calendar.adapter';
import { MicrosoftCalendarAdapter } from './microsoft-calendar.adapter';

const ADAPTER_BY_PROVIDER = {
  [CalendarProvider.GOOGLE]: GoogleCalendarAdapter,
  [CalendarProvider.MICROSOFT]: MicrosoftCalendarAdapter,
} satisfies Record<CalendarProvider, new () => CalendarProviderClient>;

export function createCalendarAdapter(
  provider: CalendarProvider,
): CalendarProviderClient {
  return new ADAPTER_BY_PROVIDER[provider]();
}
