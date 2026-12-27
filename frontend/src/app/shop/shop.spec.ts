import { quarterHours, suggestSlug, toDayForms, toPeriods } from './shop';

describe('shop hours form', () => {
  it('keeps a lunch break when it goes to the form and back', () => {
    const hours = [
      { day: 'TUESDAY' as const, opens: '13:30:00', closes: '19:00:00' },
      { day: 'TUESDAY' as const, opens: '09:00:00', closes: '12:00:00' },
    ];

    const days = toDayForms(hours);

    expect(days[1]).toMatchObject({ open: true, opens: '09:00', breakStart: '12:00', breakEnd: '13:30', closes: '19:00' });
    expect(toPeriods(days)).toEqual([
      { day: 'TUESDAY', opens: '09:00', closes: '12:00' },
      { day: 'TUESDAY', opens: '13:30', closes: '19:00' },
    ]);
  });

  it('sends nothing for closed days', () => {
    expect(toPeriods(toDayForms([]))).toEqual([]);
  });

  it('offers every quarter hour and never hides a saved time', () => {
    expect(quarterHours('18:00')).toHaveLength(96);
    expect(quarterHours('23:59').at(-1)).toBe('23:59');
  });

  it('suggests an address that works in a link', () => {
    expect(suggestSlug('  Barbearia São João & Cia. ')).toBe('barbearia-sao-joao-cia');
  });
});
