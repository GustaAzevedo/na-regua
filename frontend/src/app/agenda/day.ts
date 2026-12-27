import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { LocalDate, minutes, shortTime, weekday } from '../shared/time';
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

export interface Day {
  date: LocalDate;
  appointments: Appointment[];
}

@Injectable({ providedIn: 'root' })
export class Days {
  private readonly http = inject(HttpClient);

  get(date?: LocalDate) {
    return this.http.get<Day>('/api/my/appointments', { params: date ? { date } : {} });
  }

  complete(id: string) {
    return this.http.post(`/api/my/appointments/${id}/completion`, {});
  }

  cancel(id: string) {
    return this.http.post(`/api/my/appointments/${id}/cancellation`, {});
  }
}

export const startOf = (appointment: Appointment) => minutes(shortTime(appointment.startsAt));

/** An appointment that ends at midnight ends at 24:00 of its own day. */
export const endOf = (appointment: Appointment) => minutes(shortTime(appointment.endsAt)) || 24 * 60;

/** Whole hours that cover the opening hours and any appointment outside them. */
export function dayRange(date: LocalDate, hours: Period[], appointments: Appointment[]): { from: number; to: number } {
  const today = hours.filter((period) => period.day === weekday(date));
  const starts = [...today.map((period) => minutes(period.opens)), ...appointments.map(startOf)];
  const ends = [...today.map((period) => minutes(period.closes)), ...appointments.map(endOf)];
  if (!starts.length) return { from: 9 * 60, to: 18 * 60 };
  return { from: Math.floor(Math.min(...starts) / 60) * 60, to: Math.ceil(Math.max(...ends) / 60) * 60 };
}

/** The appointment happening now or the next one. On another day, the first one still open. */
export function nextUp(day: Day, now: { date: LocalDate; time: string }): Appointment | null {
  const booked = day.appointments.filter((appointment) => appointment.status === 'BOOKED');
  if (day.date !== now.date) return booked[0] ?? null;
  return booked.find((appointment) => endOf(appointment) > minutes(now.time)) ?? booked.at(-1) ?? null;
}
