import type { Locale } from './locale';

export type FormatOptions = { locale: Locale; timeZone?: string };

const SECONDS_PER_DAY = 86_400;
const WEEKDAY_WINDOW_DAYS = 6;
const RELATIVE_UNITS = [
  ['day', SECONDS_PER_DAY],
  ['hour', 3600],
  ['minute', 60],
] as const;

/** Calendar day number in `timeZone`, so DST days of 23 or 25 hours still count as one day. */
const calendarDay = (date: Date, timeZone?: string) => {
  const parts = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone }).formatToParts(date);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day')) / (SECONDS_PER_DAY * 1000);
};

const capitalize = (text: string, locale: Locale) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

export const formatMessageTime = (date: Date, { locale, timeZone }: FormatOptions) =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone }).format(date);

/** Time today, "Yesterday", weekday within a week, otherwise a short date. */
export const formatConversationDate = (date: Date, now: Date, options: FormatOptions) => {
  const { locale, timeZone } = options;
  const daysAgo = calendarDay(now, timeZone) - calendarDay(date, timeZone);
  if (daysAgo <= 0) return formatMessageTime(date, options);
  if (daysAgo === 1) return capitalize(new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-1, 'day'), locale);
  if (daysAgo <= WEEKDAY_WINDOW_DAYS) return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone }).format(date);
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone }).format(date);
};

/** "now", "5 minutes ago", "3 hours ago", "yesterday"; a future date counts as now. */
export const formatRelativeLastSeen = (date: Date, now: Date, { locale }: Pick<FormatOptions, 'locale'>) => {
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const secondsAgo = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
  for (const [unit, size] of RELATIVE_UNITS) {
    if (secondsAgo >= size) return formatter.format(-Math.trunc(secondsAgo / size), unit);
  }
  return formatter.format(0, 'second');
};
