import { Mark } from '../shared/ruler';
import { datesFrom, LocalDate, LocalTime, minutes, weekday } from '../shared/time';
import { Period } from '../shop/shop';

/** The API opens bookings 60 days ahead. */
export const DAYS_AHEAD = 60;

export function isOpen(date: LocalDate, hours: Period[]): boolean {
  return hours.some((period) => period.day === weekday(date));
}

export function openDays(today: LocalDate, hours: Period[]): LocalDate[] {
  return datesFrom(today, DAYS_AHEAD + 1).filter((date) => isOpen(date, hours));
}

export function byPartOfDay(times: LocalTime[]): { name: 'morning' | 'afternoon' | 'evening'; times: LocalTime[] }[] {
  const between = (from: number, to: number) => times.filter((time) => minutes(time) >= from * 60 && minutes(time) < to * 60);
  return [
    { name: 'morning' as const, times: between(0, 12) },
    { name: 'afternoon' as const, times: between(12, 18) },
    { name: 'evening' as const, times: between(18, 24) },
  ].filter((part) => part.times.length > 0);
}

/** The opening period around the chosen time, with whatever the service can't use shown as taken. */
export function rulerFor(date: LocalDate, hours: Period[], free: LocalTime[], serviceMinutes: number, chosen: LocalTime) {
  const at = minutes(chosen);
  const period = hours.find((p) => p.day === weekday(date) && minutes(p.opens) <= at && at < minutes(p.closes));
  if (!period) return null;
  const from = minutes(period.opens);
  const to = minutes(period.closes);
  const usable = free.map(minutes).filter((start) => start >= from && start < to);
  const marks: Mark[] = [];
  for (let quarter = from; quarter < to; quarter += 15) {
    if (usable.some((start) => start <= quarter && quarter < start + serviceMinutes)) continue;
    const last = marks.at(-1);
    if (last?.end === quarter) last.end = quarter + 15;
    else marks.push({ start: quarter, end: quarter + 15, kind: 'taken' });
  }
  marks.push({ start: at, end: at + serviceMinutes, kind: 'chosen' });
  return { from, to, marks };
}

/** A calendar file for the phone's own agenda. The time zone goes along, so a trip doesn't move the haircut. */
export function calendarFile(booking: { id: string; shop: string; service: string; startsAt: string; endsAt: string }, timeZone: string): string {
  const stamp = (value: string) => value.replace(/[-:]/g, '').slice(0, 15).padEnd(15, '0');
  const text = (value: string) => value.replace(/([\\,;])/g, '\\$1').replace(/\s+/g, ' ');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Na Regua//EN', 'BEGIN:VEVENT', `UID:${booking.id}@na-regua`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;TZID=${timeZone}:${stamp(booking.startsAt)}`, `DTEND;TZID=${timeZone}:${stamp(booking.endsAt)}`,
    `SUMMARY:${text(`${booking.service}, ${booking.shop}`)}`, 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}
