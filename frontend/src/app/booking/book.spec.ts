import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app';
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
    await press('Continuar com 10:15');
    type('name', 'Ana Souza');
    type('phone', '(48) 90000-0000');
    await press('Agendar');

    const request = http.expectOne('/api/shops/central/appointments');
    expect(request.request.body).toMatchObject({ serviceId: 's1', customerName: 'Ana Souza', customerPhone: '(48) 90000-0000' });
    expect(request.request.body.startsAt).toMatch(/^\d{4}-\d\d-\d\dT10:15:00$/);
    const date = request.request.body.startsAt.slice(0, 10);
    request.flush({ id: 'a1', shop: 'Central', service: 'Corte', startsAt: `${date}T10:15:00`, endsAt: `${date}T11:00:00`, cancelCode: 'secret' });
    await settle();

    expect(page.querySelector('h1')!.textContent).toContain('Marcado, Ana.');
    expect(page.querySelector<HTMLInputElement>('.copy')!.value).toMatch(/\/cancelar\/a1#secret$/);
  });

  it('returns to fresh times, keeping the form, when someone else took the slot', async () => {
    await press('Continuar com 09:00');
    type('name', 'Ana Souza');
    type('phone', '48900000000');
    await press('Agendar');
    await answer('/api/shops/central/appointments', { code: 'SLOT_TAKEN' }, 409);
    await answer('/api/shops/central', shop);
    await answer('/api/shops/central/free-times', ['10:15:00']);

    expect(TestBed.inject(Router).url).toBe('/b/central');
    expect(page.querySelector('[role=alert]')!.textContent).toContain('Alguém acabou de pegar esse horário');
    await press('Continuar com 10:15');
    await settle();
    expect(page.querySelector<HTMLInputElement>('[name=name]')!.value).toBe('Ana Souza');
  });
});
