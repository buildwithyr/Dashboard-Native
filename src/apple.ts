import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

export const canReadAppleData =
  Platform.OS === 'ios' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

export type AppleSection = 'calendar' | 'reminders';

export type AppleItem = {
  key: string;
  title: string;
  detail: string;
};

export type AppleResult =
  | { kind: 'permission'; canAskAgain: boolean }
  | { kind: 'items'; items: AppleItem[] };

const dateFormat = new Intl.DateTimeFormat('de-AT', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const timeFormat = new Intl.DateTimeFormat('de-AT', {
  hour: '2-digit',
  minute: '2-digit',
});
const maxItems = 8;

function dueTime(date: string | Date | undefined) {
  const time = date ? new Date(date).getTime() : NaN;
  return Number.isFinite(time) ? time : Infinity;
}

export async function readAppleData(
  section: AppleSection,
  requestAccess: boolean,
): Promise<AppleResult> {
  const Calendar = await import('expo-calendar/legacy');

  if (section === 'calendar') {
    const permission = requestAccess
      ? await Calendar.requestCalendarPermissionsAsync()
      : await Calendar.getCalendarPermissionsAsync();
    if (!permission.granted) {
      return { kind: 'permission', canAskAgain: permission.canAskAgain };
    }

    const now = new Date();
    const end = new Date(now);
    end.setDate(now.getDate() + 7);
    const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    const calendarNames = new Map(calendars.map(({ id, title }) => [id, title]));
    const events = calendars.length
      ? await Calendar.getEventsAsync([...calendarNames.keys()], now, end)
      : [];

    return {
      kind: 'items',
      items: events
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
        .slice(0, maxItems)
        .map((event) => {
          const start = new Date(event.startDate);
          const time = event.allDay ? 'Ganztägig' : timeFormat.format(start);
          return {
            key: `${event.calendarId}:${event.id}:${event.startDate}`,
            title: event.title || 'Termin ohne Titel',
            detail: [dateFormat.format(start), time, calendarNames.get(event.calendarId)]
              .filter(Boolean)
              .join(' · '),
          };
        }),
    };
  }

  const permission = requestAccess
    ? await Calendar.requestRemindersPermissionsAsync()
    : await Calendar.getRemindersPermissionsAsync();
  if (!permission.granted) {
    return { kind: 'permission', canAskAgain: permission.canAskAgain };
  }

  const lists = await Calendar.getCalendarsAsync(Calendar.EntityTypes.REMINDER);
  const listNames = new Map(lists.map(({ id, title }) => [id, title]));
  const reminders = lists.length
    ? await Calendar.getRemindersAsync([...listNames.keys()], Calendar.ReminderStatus.INCOMPLETE, null, null)
    : [];

  return {
    kind: 'items',
    items: reminders
      .sort((a, b) => {
        const first = dueTime(a.dueDate);
        const second = dueTime(b.dueDate);
        return first === second
          ? (a.title ?? '').localeCompare(b.title ?? '', 'de-AT')
          : first - second;
      })
      .slice(0, maxItems)
      .map((reminder, index) => ({
        key: reminder.id ?? `reminder-${index}`,
        title: reminder.title || 'Erinnerung ohne Titel',
        detail: [
          Number.isFinite(dueTime(reminder.dueDate))
            ? dateFormat.format(dueTime(reminder.dueDate))
            : 'Ohne Fälligkeit',
          reminder.calendarId && listNames.get(reminder.calendarId),
        ].filter(Boolean).join(' · '),
      })),
  };
}
