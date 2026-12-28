import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app';
import { language } from '../shared/language';
import { WEEKDAYS } from '../shared/time';

const shop = {
  profile: { slug: 'central', name: 'Central', phone: '4800000000', city: 'Florianópolis', timeZone: 'America/Sao_Paulo' },
  hours: WEEKDAYS.map((day) => ({ day, opens: '09:00:00', closes: '12:00:00' })),
  services: [{ id: 's1', name: 'Corte', durationMinutes: 45, priceCents: 5000 }],
};

describe('booking', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let page: HTMLElement;

  const settle = async () => {
    for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve));
    harness.detectChanges();
    await harness.fixture.whenStable();
  };
  const answer = async (url: string, body: object, status = 200) => {
    http.expectOne((request) => request.url === url).flush(body, { status, statusText: String(status) });
    await settle();
  };
  const press = async (text: string) => {
    const target = [...page.querySelectorAll<HTMLElement>('button, a')].find((el) => el.textContent!.trim().startsWith(text));
    expect(target, text).toBeTruthy();
    target!.click();
    await settle();
  };
  const type = (name: string, value: string) => {
    const field = page.querySelector<HTMLInputElement>(`[name=${name}]`)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
  };

  beforeEach(async () => {
    language.set('en');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes, withComponentInputBinding())],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/b/central');
    page = harness.fixture.nativeElement;
    await settle();
    await answer('/api/shops/central', shop);
    await answer('/api/shops/central/free-times', ['09:00:00', '10:15:00']);
  });

  it('sends the chosen time and shows a link that cancels it', async () => {
    await press('10:15');
    await press('Continue with 10:15');
    type('name', 'Ana Souza');
    type('phone', '(48) 90000-0000');
    await press('Book');

    const request = http.expectOne('/api/shops/central/appointments');
    expect(request.request.body).toMatchObject({ serviceId: 's1', customerName: 'Ana Souza', customerPhone: '(48) 90000-0000' });
    expect(request.request.body.startsAt).toMatch(/^\d{4}-\d\d-\d\dT10:15:00$/);
    const date = request.request.body.startsAt.slice(0, 10);
    request.flush({ id: 'a1', shop: 'Central', service: 'Corte', startsAt: `${date}T10:15:00`, endsAt: `${date}T11:00:00`, cancelCode: 'secret' });
    await settle();

    expect(page.querySelector('h1')!.textContent).toContain('Booked, Ana.');
    expect(page.querySelector<HTMLInputElement>('.copy')!.value).toMatch(/\/cancel\/a1#secret$/);
  });

  it('changes the language without losing the choice', async () => {
    await press('10:15');
    const picker = page.querySelector<HTMLSelectElement>('nr-language select')!;
    picker.value = 'pt';
    picker.dispatchEvent(new Event('change'));
    await settle();

    expect(page.querySelector('h1')!.textContent).toBe('Quando fica bom?');
    expect(page.querySelector('.dock')!.textContent).toContain('Continuar com 10:15');
  });

  it('keeps the field for bots away from people', async () => {
    await press('Continue with 09:00');
    const trap = page.querySelector<HTMLInputElement>('[name=website]')!;

    expect([trap.tabIndex, trap.getAttribute('aria-hidden'), trap.value]).toEqual([-1, 'true', '']);
  });

  it('returns to fresh times, keeping the form, when someone else took the slot', async () => {
    await press('Continue with 09:00');
    type('name', 'Ana Souza');
    type('phone', '48900000000');
    await press('Book');
    await answer('/api/shops/central/appointments', { code: 'SLOT_TAKEN' }, 409);
    await answer('/api/shops/central', shop);
    await answer('/api/shops/central/free-times', ['10:15:00']);

    expect(TestBed.inject(Router).url).toBe('/b/central');
    expect(page.querySelector('[role=alert]')!.textContent).toContain('Someone just took this time');
    await press('Continue with 10:15');
    await settle();
    expect(page.querySelector<HTMLInputElement>('[name=name]')!.value).toBe('Ana Souza');
  });
});
