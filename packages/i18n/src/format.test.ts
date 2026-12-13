import { describe, expect, it } from 'vitest';

import { formatConversationDate, formatMessageTime, formatRelativeLastSeen } from './format';

const flat = (text: string) => text.replace(/\s/g, ' ');
const NY = 'America/New_York';
const iso = (value: string) => new Date(value);

describe('formatMessageTime', () => {
  const date = iso('2026-06-10T15:05:00Z');

  it.each([
    ['en', '3:05 PM'],
    ['pt-BR', '15:05'],
    ['es', '15:05'],
  ] as const)('formats in %s', (locale, expected) => {
    expect(flat(formatMessageTime(date, { locale, timeZone: 'UTC' }))).toBe(expected);
  });

  it('honors the injected time zone', () => {
    expect(formatMessageTime(date, { locale: 'pt-BR', timeZone: 'Asia/Tokyo' })).toBe('00:05');
  });
});

describe('formatConversationDate', () => {
  const now = iso('2026-06-10T15:00:00Z');
  const options = (locale: 'en' | 'pt-BR' | 'es') => ({ locale, timeZone: 'UTC' });

  it('shows the time for today, including a future clock skew', () => {
    expect(formatConversationDate(iso('2026-06-10T08:30:00Z'), now, options('pt-BR'))).toBe('08:30');
    expect(formatConversationDate(iso('2026-06-10T23:30:00Z'), now, options('pt-BR'))).toBe('23:30');
  });

  it.each([
    ['en', 'Yesterday'],
    ['pt-BR', 'Ontem'],
    ['es', 'Ayer'],
  ] as const)('says yesterday in %s', (locale, expected) => {
    expect(formatConversationDate(iso('2026-06-09T10:00:00Z'), now, options(locale))).toBe(expected);
  });

  it.each([
    ['en', 'Saturday'],
    ['pt-BR', 'sábado'],
    ['es', 'sábado'],
  ] as const)('shows the weekday within a week in %s', (locale, expected) => {
    expect(formatConversationDate(iso('2026-06-06T10:00:00Z'), now, options(locale))).toBe(expected);
  });

  it.each([
    ['en', '6/3/26'],
    ['pt-BR', '03/06/2026'],
    ['es', '3/6/26'],
  ] as const)('shows a short date after a week in %s', (locale, expected) => {
    expect(flat(formatConversationDate(iso('2026-06-03T10:00:00Z'), now, options(locale)))).toBe(expected);
  });

  it('treats 23:59:59 and 00:00:01 as consecutive days (midnight edge)', () => {
    const after = iso('2026-06-10T00:00:01Z');
    expect(formatConversationDate(iso('2026-06-09T23:59:59Z'), after, options('en'))).toBe('Yesterday');
    expect(formatConversationDate(iso('2026-06-10T00:00:00Z'), after, options('en'))).toBe('12:00 AM'.replace(' ', ' '));
  });

  it('decides the day in the injected time zone', () => {
    const date = iso('2026-06-09T20:00:00Z');
    const instant = iso('2026-06-10T02:00:00Z');
    expect(formatConversationDate(date, instant, { locale: 'en', timeZone: 'UTC' })).toBe('Yesterday');
    expect(flat(formatConversationDate(date, instant, { locale: 'en', timeZone: 'America/Los_Angeles' }))).toBe('1:00 PM');
  });

  it('counts calendar days across the spring-forward DST day', () => {
    const now = iso('2026-03-09T04:30:00Z');
    expect(formatConversationDate(iso('2026-03-08T06:30:00Z'), now, { locale: 'en', timeZone: NY })).toBe('Yesterday');
  });

  it('counts calendar days across the fall-back DST day (25 hours)', () => {
    const now = iso('2026-11-02T05:30:00Z');
    expect(formatConversationDate(iso('2026-11-01T04:30:00Z'), now, { locale: 'en', timeZone: NY })).toBe('Yesterday');
    expect(flat(formatConversationDate(iso('2026-11-02T05:05:00Z'), now, { locale: 'en', timeZone: NY }))).toBe('12:05 AM');
  });
});

describe('formatRelativeLastSeen', () => {
  const now = iso('2026-06-10T15:00:00Z');
  const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  it.each([
    ['en', 'now'],
    ['pt-BR', 'agora'],
    ['es', 'ahora'],
  ] as const)('says now in %s', (locale, expected) => {
    expect(formatRelativeLastSeen(ago(20), now, { locale })).toBe(expected);
  });

  it.each([
    ['en', 5 * 60, '5 minutes ago'],
    ['pt-BR', 5 * 60, 'há 5 minutos'],
    ['es', 5 * 60, 'hace 5 minutos'],
    ['en', 3 * 3600 + 120, '3 hours ago'],
    ['pt-BR', 2 * 86_400 + 5, 'anteontem'],
    ['pt-BR', 3 * 86_400, 'há 3 dias'],
    ['es', 86_400, 'ayer'],
  ] as const)('formats %s %i seconds ago', (locale, seconds, expected) => {
    expect(formatRelativeLastSeen(ago(seconds), now, { locale })).toBe(expected);
  });

  it('treats a future date as now', () => {
    expect(formatRelativeLastSeen(new Date(now.getTime() + 60_000), now, { locale: 'en' })).toBe('now');
  });
});
