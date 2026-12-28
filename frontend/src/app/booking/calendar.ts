import { Mark } from '../shared/ruler';
import { addDays, LocalDate, LocalTime, minutes, weekday } from '../shared/time';
import { Period } from '../shop/shop';

/** The API opens bookings 60 days ahead. */
const DAYS_AHEAD = 60;
const DAYS_SHOWN = 14;

export function openDays(today: LocalDate, hours: Period[]): LocalDate[] {
  const open = new Set(hours.map((period) => period.day));
  return Array.from({ length: DAYS_AHEAD + 1 }, (_, i) => addDays(today, i))
    .filter((date) => open.has(weekday(date))).slice(0, DAYS_SHOWN);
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
