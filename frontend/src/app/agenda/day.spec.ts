import { Appointment, dayRange, nextUp } from './day';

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

    expect(dayRange('2027-01-04', hours, [appointment('late', '18:15', '19:00')])).toEqual({ from: 540, to: 1140 });
    expect(dayRange('2027-01-05', hours, [])).toEqual({ from: 540, to: 1080 });
  });
});
