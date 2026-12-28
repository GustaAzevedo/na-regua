import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { clock, LocalDate, LocalTime, minutes, shortTime, weekday } from '../shared/time';
import { Period } from '../shop/shop';

export interface Appointment {
  id: string;
  service: string;
  priceCents: number;
  customerName: string;
  customerPhone: string;
  startsAt: string;
  endsAt: string;
  status: 'BOOKED' | 'COMPLETED' | 'CANCELED';
}

/** One or more days, starting at a date. */
export interface Day {
  date: LocalDate;
  appointments: Appointment[];
}

export interface Now {
  date: LocalDate;
  time: LocalTime;
}

/** Minutes since midnight. */
export interface Stretch {
  from: number;
  to: number;
}

@Injectable({ providedIn: 'root' })
export class Days {
  private readonly http = inject(HttpClient);

  get(date?: LocalDate, days = 1) {
    return this.http.get<Day>('/api/my/appointments', { params: date ? { date, days } : { days } });
  }

  move(id: string, date: LocalDate, time: LocalTime) {
    return this.http.put(`/api/my/appointments/${id}/time`, { startsAt: `${date}T${time}:00` });
  }

  complete(id: string) {
    return this.http.post(`/api/my/appointments/${id}/completion`, {});
  }

  cancel(id: string) {
    return this.http.post(`/api/my/appointments/${id}/cancellation`, {});
  }
}

export const dateOf = (appointment: Appointment): LocalDate => appointment.startsAt.slice(0, 10);
export const startOf = (appointment: Appointment) => minutes(shortTime(appointment.startsAt));

/** An appointment that ends at midnight ends at 24:00 of its own day. */
export const endOf = (appointment: Appointment) => minutes(shortTime(appointment.endsAt)) || 24 * 60;

export function started(appointment: Appointment, now: Now): boolean {
  return dateOf(appointment) < now.date || (dateOf(appointment) === now.date && startOf(appointment) <= minutes(now.time));
}

/** Whole hours that cover the opening hours of the days and any appointment outside them. */
export function dayRange(dates: LocalDate[], hours: Period[], appointments: Appointment[]): Stretch {
  const open = new Set(dates.map(weekday));
  const periods = hours.filter((period) => open.has(period.day));
  const starts = [...periods.map((period) => minutes(period.opens)), ...appointments.map(startOf)];
  const ends = [...periods.map((period) => minutes(period.closes)), ...appointments.map(endOf)];
  if (!starts.length) return { from: 9 * 60, to: 18 * 60 };
  return { from: Math.floor(Math.min(...starts) / 60) * 60, to: Math.ceil(Math.max(...ends) / 60) * 60 };
}

function periodsOf(date: LocalDate, hours: Period[]): Stretch[] {
  return hours.filter((period) => period.day === weekday(date))
    .map((period) => ({ from: minutes(period.opens), to: minutes(period.closes) })).sort((a, b) => a.from - b.from);
}

/** When the doors are closed inside the hours on screen. Between two periods, it's a break. */
export function closedIn(date: LocalDate, hours: Period[], range: Stretch): (Stretch & { pause: boolean })[] {
  const closed = [];
  let at = range.from;
  const periods = periodsOf(date, hours);
  for (const [index, period] of periods.entries()) {
    if (period.from > at) closed.push({ from: at, to: period.from, pause: index > 0 });
    at = Math.max(at, period.to);
  }
  if (at < range.to) closed.push({ from: at, to: range.to, pause: false });
  return closed;
}

/** Every quarter of an hour that still fits something with this length. The API has the last word. */
export function freeStarts(date: LocalDate, hours: Period[], appointments: Appointment[], length: number, now: Now, except?: string): LocalTime[] {
  const taken = appointments.filter((one) => one.status !== 'CANCELED' && one.id !== except && dateOf(one) === date);
  const free: LocalTime[] = [];
  for (const period of periodsOf(date, hours)) {
    for (let start = period.from; start + length <= period.to; start += 15) {
      const passed = date < now.date || (date === now.date && start <= minutes(now.time));
      if (!passed && !taken.some((one) => start < endOf(one) && startOf(one) < start + length)) free.push(clock(start));
    }
  }
  return free;
}

/** The appointment happening now or the next one. On another day, the first one still open. */
export function nextUp(day: Day, now: Now): Appointment | null {
  const booked = day.appointments.filter((appointment) => appointment.status === 'BOOKED');
  if (day.date !== now.date) return booked[0] ?? null;
  return booked.find((appointment) => endOf(appointment) > minutes(now.time)) ?? booked.at(-1) ?? null;
}

/** The same service always gets the same one of the five tones, even after it leaves the list of services. */
export function toneOf(service: string, services: { name: string }[]): number {
  const known = services.findIndex((one) => one.name === service);
  const sum = [...service].reduce((total, letter) => total + letter.codePointAt(0)!, 0);
  return (known >= 0 ? known : sum) % 5 + 1;
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ''].map((word) => [...(word ?? '')][0] ?? '').join('').toUpperCase();
}

export function phoneText(digits: string): string {
  return digits.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
}
