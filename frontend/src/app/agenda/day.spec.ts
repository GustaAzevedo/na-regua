import { Appointment, closedIn, dayRange, freeStarts, nextUp, toneOf } from './day';

const appointment = (id: string, start: string, end: string, status: Appointment['status'] = 'BOOKED'): Appointment => ({
  id, status, service: 'Corte', priceCents: 5000, customerName: 'Ana', customerPhone: '4890',
  startsAt: `2027-01-04T${start}:00`, endsAt: `2027-01-04T${end}:00`,
});

describe('agenda', () => {
  const day = {
    date: '2027-01-04',
    appointments: [
      appointment('canceled', '09:00', '09:45', 'CANCELED'), appointment('first', '09:00', '09:45'), appointment('second', '10:15', '11:00'),
    ],
  };

  it('points to whoever is in the chair, then to the next customer', () => {
    const at = (time: string) => nextUp(day, { date: '2027-01-04', time })!.id;

    expect([at('08:00'), at('09:30'), at('09:45'), at('10:20')]).toEqual(['first', 'first', 'second', 'second']);
  });

  it('keeps the last open appointment in view after it ends, so it can be completed', () => {
    expect(nextUp(day, { date: '2027-01-04', time: '15:00' })!.id).toBe('second');
  });

  it('covers whole hours, including an appointment outside the current opening hours', () => {
    const hours = [{ day: 'MONDAY' as const, opens: '09:30:00', closes: '18:00:00' }];

    expect(dayRange(['2027-01-04'], hours, [appointment('late', '18:15', '19:00')])).toEqual({ from: 540, to: 1140 });
    expect(dayRange(['2027-01-05'], hours, [])).toEqual({ from: 540, to: 1080 });
  });

  const split = [{ day: 'MONDAY' as const, opens: '09:00:00', closes: '12:00:00' }, { day: 'MONDAY' as const, opens: '13:00:00', closes: '18:00:00' }];

  it('tells a break from closed hours', () => {
    expect(closedIn('2027-01-04', split, { from: 480, to: 1140 })).toEqual([
      { from: 480, to: 540, pause: false }, { from: 720, to: 780, pause: true }, { from: 1080, to: 1140, pause: false },
    ]);
  });

  it('offers only starts that fit between bookings, breaks and the present', () => {
    const free = (length: number, time = '08:00', except?: string) =>
      freeStarts('2027-01-04', split, day.appointments, length, { date: '2027-01-04', time }, except);

    // Booked from 9:00 to 9:45 and from 10:15 to 11:00. The canceled one doesn't count.
    expect(free(45).slice(0, 2)).toEqual(['11:00', '11:15']);
    expect(free(30)[0]).toBe('09:45');
    expect(free(45)).not.toContain('11:30');
    expect(free(45, '08:00', 'first')[0]).toBe('09:00');
    expect(free(45, '17:00')).toEqual(['17:15']);
    expect(freeStarts('2027-01-04', split, [], 45, { date: '2027-01-05', time: '08:00' })).toEqual([]);
  });

  it('gives a removed service the same tone every time', () => {
    const services = [{ name: 'Corte' }, { name: 'Barba' }];

    expect([toneOf('Corte', services), toneOf('Barba', services)]).toEqual([1, 2]);
    expect(toneOf('Antigo', services)).toBe(toneOf('Antigo', []));
  });
});
