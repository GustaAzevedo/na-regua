import { Component, computed, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LanguagePicker, t } from '../shared/language';
import { price } from '../shared/money';
import { problemCode, problemText } from '../shared/problem';
import { Ruler } from '../shared/ruler';
import { dayNumber, duration, LocalDate, LocalTime, longDate, minutes, nowIn, shortTime, shortWeekday } from '../shared/time';
import { OfferedService, Shop } from '../shop/shop';
import { Shops } from '../shop/shops';
import { Appointments, Confirmation } from './appointments';
import { byPartOfDay, openDays, rulerFor } from './calendar';

const SHOWN = 8;

@Component({
  selector: 'nr-book',
  imports: [FormsModule, LanguagePicker, Ruler, RouterLink],
  template: `
    <main class="phone">
      @if (confirmation(); as done) {
        <h1 #title tabindex="-1">{{ t().book.done(firstName()) }}</h1>
        <p class="lead">{{ t().book.summary(longDate(date()), shortTime(done.startsAt), shortTime(done.endsAt), done.shop) }}</p>
        @if (ruler(); as r) { <nr-ruler [from]="r.from" [to]="r.to" [marks]="chosenOnly()" /> }
        <section>
          <h2>{{ t().book.keepTitle }}</h2>
          <p>{{ t().book.keep }}</p>
          <input class="copy" readonly [value]="cancelLink()" [attr.aria-label]="t().book.link" #link (focus)="link.select()">
          <button type="button" class="btn" (click)="copy(link)">{{ copied() ? t().book.copied : t().book.copy }}</button>
          <a class="btn second" [routerLink]="['/cancel', done.id]" [fragment]="done.cancelCode">{{ t().book.cancel }}</a>
        </section>
      } @else if (shop(); as current) {
        @if (step() === 'details' && time() && service()) {
          <a class="link" [routerLink]="[]">{{ t().back }}</a>
          <h1 #title tabindex="-1">{{ t().book.at(longDate(date()), time()) }}</h1>
          <p class="lead">{{ service()!.name }}, {{ duration(service()!.durationMinutes) }}, {{ price(service()!.priceCents) }}</p>
          <form class="fields" (ngSubmit)="book()">
            <label>{{ t().book.name }} <input name="name" autocomplete="name" [(ngModel)]="name" required maxlength="80"></label>
            <label>{{ t().book.phone }} <input name="phone" type="tel" autocomplete="tel" [(ngModel)]="phone" required [placeholder]="t().book.phoneExample" [attr.aria-describedby]="problem() ? 'problem' : null"></label>
            <p>{{ t().book.phoneUse }}</p>
            <input class="trap" name="website" [(ngModel)]="website" tabindex="-1" autocomplete="off" aria-hidden="true">
            @if (problem()) { <p id="problem" class="problem" role="alert">{{ problem() }}</p> }
            <button class="btn" [disabled]="busy()">{{ t().book.send }}</button>
          </form>
        } @else {
          <header class="top"><div><h2>{{ current.profile.name }}</h2><p>{{ current.profile.city }}</p></div><nr-language /></header>
          <h1 #title tabindex="-1">{{ t().book.title }}</h1>
          @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
          @if (!current.services.length || !days().length) {
            <p class="lead">{{ t().book.closed }}</p>
          } @else {
            <div class="services" role="group" [attr.aria-label]="t().book.service">
              @for (option of current.services; track option.id) {
                <button type="button" class="pick" [attr.aria-pressed]="option.id === service()?.id" (click)="chooseService(option)">
                  <strong>{{ option.name }}</strong><span>{{ duration(option.durationMinutes) }}</span><span>{{ price(option.priceCents) }}</span></button>
              }
            </div>
            <div class="days" role="group" [attr.aria-label]="t().book.day">
              @for (day of days(); track day) {
                <button type="button" class="pick" [attr.aria-pressed]="day === date()" [attr.aria-label]="longDate(day)" (click)="chooseDay(day)">
                  <span>{{ shortWeekday(day) }}</span><span>{{ dayNumber(day) }}</span></button>
              }
            </div>
            @if (ruler(); as r) { <nr-ruler [from]="r.from" [to]="r.to" [marks]="r.marks" /> }
            <p class="sr" role="status">{{ times() === null ? '' : t().book.free(times()!.length) }}</p>
            <div class="times">
              @for (part of parts(); track part.name) {
                <div role="group" [attr.aria-label]="t().book.parts[part.name]">
                  <h3>{{ t().book.parts[part.name] }}</h3>
                  <div class="grid">
                    @for (option of visible(part); track option) {
                      <button type="button" class="pick hour" [attr.aria-pressed]="option === time()" (click)="time.set(option)">{{ option }}</button>
                    }
                    @if (visible(part).length < part.times.length) {
                      <button type="button" class="pick" (click)="expand(part.name)" [attr.aria-label]="t().book.moreOf(t().book.parts[part.name])">{{ t().book.more }}</button>
                    }
                  </div>
                </div>
              }
              @if (times()?.length === 0) { <p class="lead">{{ t().book.full }}</p> }
            </div>
            @if (time()) { <div class="dock"><a class="btn" [routerLink]="[]" [queryParams]="{ step: 'details' }">{{ t().book.next(time()) }}</a></div> }
          }
        }
      } @else if (problem()) {
        <h1>{{ t().book.failed }}</h1>
        <p class="problem" role="alert">{{ problem() }}</p>
        <a class="btn second" routerLink="/">{{ t().book.others }}</a>
      }
    </main>`,
  styles: `
    header p { margin-top: 4px }
    .services { display: grid; gap: 6px }
    .services .pick { display: grid; grid-template-columns: 1fr 84px 76px; gap: 8px; text-align: left; padding: 0 16px; min-height: 52px; align-items: center }
    .services .pick span:last-child { text-align: right }
    .days { display: flex; gap: 8px; overflow-x: auto; margin-inline: -24px; padding: 4px 24px; scrollbar-width: none }
    .days .pick { flex: none; width: 62px; min-height: 60px; display: grid; place-content: center; line-height: 1.35 }
    .times { display: grid; gap: 20px; min-height: 180px; align-content: start }
    h3 { margin-bottom: 8px }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px }
    .hour[aria-pressed=true] { background: var(--naregua-chosen) }
    .dock { position: sticky; bottom: 0; display: grid; margin: 0 -24px -32px; padding: 14px 24px 20px; background: var(--naregua-bg) }
    section { display: grid; gap: 12px; margin-top: 24px }
    .copy { font-size: 14px; text-overflow: ellipsis }`,
})
export class Book {
  private readonly shops = inject(Shops);
  private readonly appointments = inject(Appointments);
  private readonly router = inject(Router);

  readonly slug = input.required<string>();
  /** From the address, so the browser's back button returns to the times. */
  readonly step = input<string>();

  protected readonly shop = signal<Shop | null>(null);
  protected readonly service = signal<OfferedService | null>(null);
  protected readonly date = signal<LocalDate>('');
  protected readonly time = signal<LocalTime>('');
  protected readonly times = signal<LocalTime[] | null>(null);
  protected readonly confirmation = signal<Confirmation | null>(null);
  protected readonly problem = signal('');
  protected readonly busy = signal(false);
  protected readonly copied = signal(false);
  private readonly expanded = signal<string[]>([]);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  protected readonly t = t;
  /** Hidden from people. Only a bot fills it in. */
  protected website = '';
  protected name = '';
  protected phone = '';

  protected readonly days = computed(() => {
    const shop = this.shop();
    return shop ? openDays(nowIn(shop.profile.timeZone).date, shop.hours) : [];
  });
  protected readonly parts = computed(() => byPartOfDay(this.times() ?? []));
  protected readonly ruler = computed(() => {
    const shop = this.shop();
    const service = this.service();
    return shop && service && this.time()
      ? rulerFor(this.date(), shop.hours, this.times() ?? [], service.durationMinutes, this.time()) : null;
  });
  protected readonly chosenOnly = computed(() => this.ruler()?.marks.filter((mark) => mark.kind === 'chosen') ?? []);
  protected readonly cancelLink = computed(() => {
    const done = this.confirmation();
    return done ? `${location.origin}/cancel/${done.id}#${done.cancelCode}` : '';
  });
  /** Ignores the answer of an older choice that arrives late. */
  private request = 0;
  private firstView = true;

  protected readonly price = price;
  protected readonly duration = duration;
  protected readonly longDate = longDate;
  protected readonly shortTime = shortTime;
  protected readonly shortWeekday = shortWeekday;
  protected readonly dayNumber = dayNumber;

  constructor() {
    effect(() => void this.open(this.slug()));
    // Moves the focus when the step changes, so a screen reader announces the new one.
    effect(() => {
      const title = this.title();
      if (!title) return;
      if (!this.firstView) title.nativeElement.focus();
      this.firstView = false;
    });
  }

  protected firstName(): string {
    return this.name.trim().split(/\s+/)[0] ?? '';
  }

  protected visible(part: { name: string; times: LocalTime[] }): LocalTime[] {
    if (part.times.length <= SHOWN || this.expanded().includes(part.name)) return part.times;
    return part.times.slice(0, SHOWN - 1);
  }

  protected expand(part: string) {
    this.expanded.update((parts) => [...parts, part]);
  }

  protected chooseService(service: OfferedService) {
    this.service.set(service);
    void this.loadTimes();
  }

  protected chooseDay(day: LocalDate) {
    this.date.set(day);
    this.expanded.set([]);
    void this.loadTimes();
  }

  protected async book() {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      this.confirmation.set(await firstValueFrom(this.appointments.book(
        this.slug(), this.service()!.id, this.date(), this.time(), this.name, this.phone, this.website)));
    } catch (error) {
      if (['SLOT_TAKEN', 'SHOP_CLOSED', 'TIME_IN_THE_PAST', 'SERVICE_NOT_FOUND'].includes(problemCode(error))) {
        // The choice is gone: go back with fresh times and keep what the person typed.
        await this.router.navigate([], { queryParams: {} });
        await this.open(this.slug(), this.date());
      }
      this.problem.set(problemText(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async copy(field: HTMLInputElement) {
    try {
      await navigator.clipboard.writeText(field.value);
      this.copied.set(true);
    } catch {
      field.focus();
    }
  }

  private async open(slug: string, keepDay?: LocalDate) {
    try {
      const shop = await firstValueFrom(this.shops.get(slug));
      this.problem.set('');
      this.shop.set(shop);
      this.service.set(shop.services.find((service) => service.id === this.service()?.id) ?? shop.services[0] ?? null);
      const days = this.days();
      if (!this.service() || !days.length) return;
      if (keepDay && days.includes(keepDay)) {
        this.date.set(keepDay);
        await this.loadTimes();
        return;
      }
      // Opens on the first day that still has a free time.
      for (const day of days.slice(0, 7)) {
        this.date.set(day);
        await this.loadTimes();
        if (this.times()?.length) return;
      }
      this.date.set(days[0]!);
    } catch (error) {
      this.problem.set(problemText(error));
    }
  }

  private async loadTimes() {
    const request = ++this.request;
    const before = this.time();
    this.problem.set('');
    try {
      const times = await firstValueFrom(this.appointments.freeTimes(this.slug(), this.service()!.id, this.date()));
      if (request !== this.request) return;
      this.times.set(times);
      // Keeps the chosen time when it still works. Otherwise suggests the closest one after it.
      this.time.set(times.find((time) => before !== '' && minutes(time) >= minutes(before)) ?? times[0] ?? '');
    } catch (error) {
      if (request !== this.request) return;
      this.times.set([]);
      this.time.set('');
      this.problem.set(problemText(error));
    }
  }
}
