import { LocalTime, minutes, shortTime, Weekday, WEEKDAYS } from '../shared/time';

export interface Profile {
  slug: string;
  name: string;
  phone: string;
  city: string;
  timeZone: string;
}

export interface Period {
  day: Weekday;
  opens: LocalTime;
  closes: LocalTime;
}

export interface OfferedService {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
}

export interface Shop {
  profile: Profile;
  hours: Period[];
  services: OfferedService[];
}

/** A day as the owner sees it in the form: open or not, with an optional break. */
export interface DayForm {
  day: Weekday;
  open: boolean;
  opens: LocalTime;
  closes: LocalTime;
  hasBreak: boolean;
  breakStart: LocalTime;
  breakEnd: LocalTime;
}

export function toDayForms(hours: Period[]): DayForm[] {
  return WEEKDAYS.map((day) => {
    const periods = hours.filter((period) => period.day === day).sort((a, b) => minutes(a.opens) - minutes(b.opens));
    const first = periods[0];
    const last = periods.at(-1);
    const hasBreak = periods.length > 1;
    return {
      day,
      open: !!first,
      opens: first ? shortTime(first.opens) : '09:00',
      closes: last ? shortTime(last.closes) : '18:00',
      hasBreak,
      breakStart: hasBreak ? shortTime(first!.closes) : '12:00',
      breakEnd: hasBreak ? shortTime(last!.opens) : '13:00',
    };
  });
}

export function toPeriods(days: DayForm[]): Period[] {
  return days.filter((day) => day.open).flatMap(({ day, opens, closes, hasBreak, breakStart, breakEnd }) =>
    hasBreak ? [{ day, opens, closes: breakStart }, { day, opens: breakEnd, closes }] : [{ day, opens, closes }]);
}

/** Turns "Barbearia São João" into "barbearia-sao-joao". */
export function suggestSlug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
}

const QUARTERS = Array.from({ length: 96 }, (_, i) =>
  `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);

/** 00:00 to 23:45, plus the current value when it was saved outside the quarters. */
export function quarterHours(current: LocalTime): LocalTime[] {
  return QUARTERS.includes(current) ? QUARTERS : [...QUARTERS, current].sort();
}
