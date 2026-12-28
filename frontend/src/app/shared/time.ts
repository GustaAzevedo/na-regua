import { language, locale } from './language';

/** Dates and times travel as text in the shop's own time zone, so the phone's zone never changes them. */
export type LocalDate = string; // 2027-01-04
export type LocalTime = string; // 09:15

export const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

const utc = (date: LocalDate) => new Date(`${date}T00:00:00Z`);

export function addDays(date: LocalDate, days: number): LocalDate {
  const moved = utc(date);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

export function weekday(date: LocalDate): Weekday {
  return WEEKDAYS[(utc(date).getUTCDay() + 6) % 7]!;
}

/** Date and time on the shop's wall clock. */
export function nowIn(timeZone: string, now = new Date()): { date: LocalDate; time: LocalTime } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

export function minutes(time: LocalTime): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

export function shortTime(value: string): LocalTime {
  return (value.includes('T') ? value.split('T')[1]! : value).slice(0, 5);
}

function format(date: LocalDate, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' }).format(utc(date));
}

/** "Wednesday, January 6" or "Quarta, 6 de janeiro" */
export function longDate(date: LocalDate): string {
  if (language() === 'en') return format(date, { weekday: 'long', day: 'numeric', month: 'long' });
  const day = format(date, { weekday: 'long' }).replace('-feira', '');
  return `${day[0]!.toUpperCase()}${day.slice(1)}, ${format(date, { day: 'numeric', month: 'long' })}`;
}

export function shortWeekday(date: LocalDate): string {
  return format(date, { weekday: 'short' }).replace('.', '');
}

export function dayNumber(date: LocalDate): number {
  return Number(date.slice(8));
}

export function duration(total: number): string {
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return hours === 0 ? `${rest} min` : rest === 0 ? `${hours} h` : `${hours} h ${rest}`;
}
