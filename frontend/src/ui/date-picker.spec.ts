import { ComponentFixture, TestBed } from '@angular/core/testing';
import { language } from '../app/shared/language';
import { addMonths, monthWeeks } from '../app/shared/time';
import { DatePicker } from './date-picker';

describe('date picker', () => {
  let fixture: ComponentFixture<DatePicker>;
  let page: HTMLElement;

  const day = (date: string) => page.querySelector<HTMLButtonElement>(`[data-day="${date}"]`);
  const press = async (key: string) => {
    page.querySelector('[role=grid]')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await fixture.whenStable();
    return page.querySelector<HTMLElement>('[tabindex="0"]')!.dataset['day'];
  };

  beforeEach(async () => {
    language.set('en');
    fixture = TestBed.createComponent(DatePicker);
    page = fixture.nativeElement;
    fixture.componentRef.setInput('value', '2027-02-10');
    fixture.componentRef.setInput('today', '2027-02-01');
    await fixture.whenStable();
  });

  it('lays out whole weeks and respects shorter months', () => {
    const weeks = monthWeeks('2027-02-10');

    expect([weeks.length, weeks[0]![0], weeks.at(-1)!.at(-1)]).toEqual([5, '2027-01-31', '2027-03-06']);
    expect([addMonths('2027-01-31', 1), addMonths('2028-02-29', -12), addMonths('2027-12-05', 1)]).toEqual(['2027-02-28', '2027-02-28', '2028-01-05']);
  });

  it('is one stop for the Tab key, and the arrows walk through the days', async () => {
    fixture.componentRef.setInput('max', '2027-03-15');
    await fixture.whenStable();

    expect(page.querySelectorAll('[role=grid] [tabindex="0"]').length).toBe(1);
    expect(await press('ArrowDown')).toBe('2027-02-17');
    expect(await press('Home')).toBe('2027-02-14');
    expect(await press('PageDown')).toBe('2027-03-14');
    expect(await press('PageDown')).toBe('2027-03-15');
    expect(fixture.componentInstance.value()).toBe('2027-02-10');
  });

  it('says why a day is closed and does not choose it', async () => {
    fixture.componentRef.setInput('enabled', (date: string) => date !== '2027-02-01');
    await fixture.whenStable();
    day('2027-02-01')!.click();

    expect(day('2027-02-01')!.getAttribute('aria-label')).toBe('Monday, February 1, not available');
    expect(fixture.componentInstance.value()).toBe('2027-02-10');
    day('2027-02-02')!.click();
    expect(fixture.componentInstance.value()).toBe('2027-02-02');
  });

  it('shows one week when compact and opens to the month', async () => {
    fixture.componentRef.setInput('compact', true);
    await fixture.whenStable();
    expect(page.querySelectorAll('tbody tr').length).toBe(1);

    page.querySelector<HTMLButtonElement>('[aria-expanded]')!.click();
    await fixture.whenStable();
    expect(page.querySelectorAll('tbody tr').length).toBe(5);
  });
});
