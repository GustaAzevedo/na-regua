import { byPartOfDay, calendarFile, openDays, rulerFor } from './calendar';
import { addDays, duration, longDate, nowIn, weekday } from '../shared/time';
import { parsePrice, price } from '../shared/money';
import { firstLanguage, language } from '../shared/language';

const hours = [
  { day: 'MONDAY' as const, opens: '09:00:00', closes: '12:00:00' },
  { day: 'MONDAY' as const, opens: '13:00:00', closes: '18:00:00' },
];

describe('calendar', () => {
  it('lists only days when the shop opens, within 60 days', () => {
    const days = openDays('2027-01-05', hours);

    expect(days.slice(0, 2)).toEqual(['2027-01-11', '2027-01-18']);
    expect(days.every((day) => weekday(day) === 'MONDAY')).toBe(true);
    expect(days.at(-1)! <= addDays('2027-01-05', 60)).toBe(true);
  });

  it('marks as taken what a 45 minute service cannot use', () => {
    // Taken from 9:00 to 9:45 and from 11:30 to 12:00.
    const free = ['09:45', '10:00', '10:15', '10:30', '10:45'];

    expect(rulerFor('2027-01-04', hours, free, 45, '10:15')).toEqual({
      from: 540, to: 720,
      marks: [
        { start: 540, end: 585, kind: 'taken' },
        { start: 690, end: 720, kind: 'taken' },
        { start: 615, end: 660, kind: 'chosen' },
      ],
    });
  });

  it('groups times and drops empty parts of the day', () => {
    expect(byPartOfDay(['09:00', '12:00', '17:45'])).toEqual([
      { name: 'morning', times: ['09:00'] },
      { name: 'afternoon', times: ['12:00', '17:45'] },
    ]);
  });
});

describe('calendar file', () => {
  it('keeps the wall clock and the zone of the shop, and escapes what the format reserves', () => {
    const file = calendarFile({ id: 'a1', shop: 'Navalha, Centro', service: 'Corte', startsAt: '2027-01-04T10:15:00', endsAt: '2027-01-04T11:00:00' }, 'America/Sao_Paulo');

    expect(file).toContain('DTSTART;TZID=America/Sao_Paulo:20270104T101500\r\n');
    expect(file).toContain('SUMMARY:Corte\\, Navalha\\, Centro\r\n');
  });
});

describe('time and money', () => {
  it("uses the shop's day, not the phone's", () => {
    const instant = new Date('2027-01-05T01:30:00Z');

    expect(nowIn('America/Sao_Paulo', instant)).toEqual({ date: '2027-01-04', time: '22:30' });
    expect(nowIn('Asia/Tokyo', instant)).toEqual({ date: '2027-01-05', time: '10:30' });
  });

  it('writes dates and durations the way people say them', () => {
    language.set('en');
    expect(longDate('2027-01-06')).toBe('Wednesday, January 6');
    language.set('pt');
    expect(longDate('2027-01-06')).toBe('Quarta, 6 de janeiro');
    expect(longDate('2027-01-09')).toBe('Sábado, 9 de janeiro');
    expect([30, 60, 75].map(duration)).toEqual(['30 min', '1 h', '1 h 15']);
  });

  it('reads prices written in either language and refuses the rest', () => {
    expect(['50', '50,5', '50.50', 'R$ 1.250,00', '1,250.00', '1.250'].map(parsePrice)).toEqual([5000, 5050, 5050, 125000, 125000, 125000]);
    expect(['', '-5', 'abc', '1.25.00', '50,555,5', '1,2,3'].map(parsePrice)).toEqual([null, null, null, null, null, null]);
    language.set('pt');
    expect([5000, 5050].map(price)).toEqual(['R$ 50', 'R$ 50,50']);
    language.set('en');
    expect(price(5050)).toBe('R$ 50.50');
  });
});

describe('language', () => {
  it('follows the last choice, then the browser, then English', () => {
    expect(firstLanguage('en', 'pt-BR')).toBe('en');
    expect(firstLanguage(null, 'pt-BR')).toBe('pt');
    expect(firstLanguage('xx', 'de-DE')).toBe('en');
  });
});
