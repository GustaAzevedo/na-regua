import { byPartOfDay, openDays, rulerFor } from './calendar';
import { addDays, duration, longDate, nowIn, weekday } from '../shared/time';
import { parsePrice, price } from '../shared/money';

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
      { name: 'Manhã', times: ['09:00'] },
      { name: 'Tarde', times: ['12:00', '17:45'] },
    ]);
  });
});

describe('time and money', () => {
  it("uses the shop's day, not the phone's", () => {
    const instant = new Date('2027-01-05T01:30:00Z');

    expect(nowIn('America/Sao_Paulo', instant)).toEqual({ date: '2027-01-04', time: '22:30' });
    expect(nowIn('Asia/Tokyo', instant)).toEqual({ date: '2027-01-05', time: '10:30' });
  });

  it('writes dates and durations the way people say them', () => {
    expect(longDate('2027-01-06')).toBe('Quarta, 6 de janeiro');
    expect(longDate('2027-01-09')).toBe('Sábado, 9 de janeiro');
    expect([30, 60, 75].map(duration)).toEqual(['30 min', '1 h', '1 h 15']);
  });

  it('reads Brazilian prices and refuses the rest', () => {
    expect(['50', '50,5', 'R$ 1.250,00'].map(parsePrice)).toEqual([5000, 5050, 125000]);
    expect(['', '50.00', '-5', 'abc', '1,234'].map(parsePrice)).toEqual([null, null, null, null, null]);
    expect([5000, 5050].map(price)).toEqual(['R$ 50', 'R$ 50,50']);
  });
});
