import { Component, computed, effect, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { DatePicker } from '../../ui/date-picker';
import { Icon } from '../../ui/icon';
import { initials } from '../agenda/day';
import { Brand } from '../shared/brand';
import { LanguagePicker, t } from '../shared/language';
import { price } from '../shared/money';
import { problemCode, problemText } from '../shared/problem';
import { Ruler } from '../shared/ruler';
import { wideScreen } from '../shared/screen';
import { addDays, duration, LocalDate, LocalTime, longDate, minutes, nowIn, shortTime } from '../shared/time';
import { OfferedService, Shop } from '../shop/shop';
import { Shops } from '../shop/shops';
import { Appointments, Confirmation } from './appointments';
import { calendarFile, DAYS_AHEAD, isOpen, openDays, rulerFor } from './calendar';
import { TimeChoice } from './time-choice';

@Component({
  selector: 'nr-book',
  imports: [Brand, DatePicker, FormsModule, Icon, LanguagePicker, Ruler, RouterLink, TimeChoice],
  template: `
    <header class="top center"><nr-brand /><nr-language /></header>
    <main class="center">
      @if (confirmation(); as done) {
        <div class="solo card">
          <span class="ok" aria-hidden="true"><ui-icon name="check" /></span>
          <div><h1 #title tabindex="-1">{{ t().book.done(firstName()) }}</h1>
            <p class="quiet lead">{{ t().book.summary(longDate(date()), shortTime(done.startsAt), shortTime(done.endsAt), done.shop) }}</p></div>
          @if (ruler(); as r) { <nr-ruler [from]="r.from" [to]="r.to" [marks]="chosenOnly()" /> }
          <div class="two">
            <a class="btn soft" [href]="calendarLink()" download="booking.ics"><ui-icon name="calendar" />{{ t().book.calendar }}</a>
            <a class="btn soft" [href]="'tel:' + shop()!.profile.phone"><ui-icon name="phone" />{{ t().book.call }}</a>
          </div>
          <section>
            <h2>{{ t().book.keepTitle }}</h2>
            <p class="quiet small">{{ t().book.keep }}</p>
            <div class="link"><input class="input copy" readonly [value]="cancelLink()" [attr.aria-label]="t().book.link" #link (focus)="link.select()">
              <button type="button" class="btn" (click)="copy(link)"><ui-icon [name]="copied() ? 'check' : 'copy'" />{{ copied() ? t().book.copied : t().book.copy }}</button></div>
            <a class="small" [routerLink]="['/cancel', done.id]" [fragment]="done.cancelCode">{{ t().book.cancel }}</a>
          </section>
        </div>
      } @else if (shop(); as current) {
        <div class="shop"><span class="avatar" aria-hidden="true">{{ initials(current.profile.name) }}</span>
          <p><strong>{{ current.profile.name }}</strong><br><span class="quiet small">{{ current.profile.city }}</span></p></div>
        @if (step() === 'details' && time() && service()) {
          <div class="details">
            <form class="card" (ngSubmit)="book()">
              <a class="back" [routerLink]="[]"><ui-icon name="chevronLeft" />{{ t().back }}</a>
              <h1 #title tabindex="-1">{{ t().book.at(longDate(date()), time()) }}</h1>
              @if (problem()) { <p id="problem" class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
              <label class="field">{{ t().book.name }} <input class="input" name="name" autocomplete="name" [(ngModel)]="name" required maxlength="80" #nameField [attr.aria-invalid]="!!nameProblem()" aria-describedby="name-problem">
                <small id="name-problem" class="wrong" role="alert">{{ nameProblem() }}</small></label>
              <label class="field">{{ t().book.phone }} <input class="input" name="phone" type="tel" autocomplete="tel" [(ngModel)]="phone" required [placeholder]="t().book.phoneExample" #phoneField [attr.aria-invalid]="!!phoneProblem()" aria-describedby="phone-problem use">
                <small id="phone-problem" class="wrong" role="alert">{{ phoneProblem() }}</small>
                <small id="use">{{ t().book.phoneUse }}</small></label>
              <input class="trap" name="website" [(ngModel)]="website" tabindex="-1" autocomplete="off" aria-hidden="true">
              <button class="btn large" [attr.aria-disabled]="busy() || null">{{ t().book.send }}</button>
            </form>
            <aside class="card">
              <h2>{{ t().book.yours }}</h2>
              @if (ruler(); as r) { <nr-ruler [from]="r.from" [to]="r.to" [marks]="chosenOnly()" /> }
              <dl>
                <div><dt>{{ t().book.service }}</dt><dd>{{ service()!.name }}</dd></div>
                <div><dt>{{ t().book.day }}</dt><dd>{{ longDate(date()) }}</dd></div>
                <div><dt>{{ t().book.time }}</dt><dd class="num">{{ time() }}, {{ duration(service()!.durationMinutes) }}</dd></div>
              </dl>
              <p class="total num"><span class="quiet small">{{ t().book.total }}</span>{{ price(service()!.priceCents) }}</p>
            </aside>
          </div>
        } @else {
          <h1 #title tabindex="-1">{{ t().book.title }}</h1>
          @if (problem()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
          @if (!current.services.length || !days().length) {
            <div class="empty card"><ui-icon name="clock" /><p>{{ t().book.closed }}</p></div>
          } @else {
            <div class="card board">
              <section class="services" role="group" aria-labelledby="service-title">
                <h2 id="service-title">{{ t().book.service }}</h2>
                @for (option of current.services; track option.id) {
                  <button type="button" class="choice" [attr.aria-pressed]="option.id === service()?.id" (click)="chooseService(option)">
                    <strong>{{ option.name }}</strong><span class="num price">{{ price(option.priceCents) }}</span><span class="num small length">{{ duration(option.durationMinutes) }}</span></button>
                }
              </section>
              <section class="day">
                <h2>{{ t().book.day }}</h2>
                <ui-date-picker [compact]="!wide()" [label]="t().book.day" [value]="date()" (valueChange)="chooseDay($event)" [today]="today()" [min]="today()" [max]="last()" [enabled]="enabled()" />
              </section>
              <section class="hours">
                <h2>{{ wide() ? longDate(date()) : t().book.time }}</h2>
                <p class="sr" role="status">{{ times() === null ? '' : t().book.free(times()!.length) }}</p>
                @if (times()?.length) { <nr-time-choice [times]="times()!" [(value)]="time" /> }
                @else if (times()) { <p class="quiet">{{ t().book.full }}</p> }
                @else { <div class="bone"></div> }
              </section>
              <footer class="dock">
                @if (ruler(); as r) { <nr-ruler [from]="r.from" [to]="r.to" [marks]="r.marks" /> }
                @if (time()) { <p class="when small">{{ longDate(date()) }}</p><a class="btn large" [routerLink]="[]" [queryParams]="{ step: 'details' }">{{ t().book.next(time()) }}</a> }
              </footer>
            </div>
          }
        }
      } @else if (problem()) {
        <div class="solo card"><h1>{{ t().book.failed }}</h1>
          <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p>
          <a class="btn soft" routerLink="/">{{ t().book.others }}</a></div>
      }
    </main>`,
  styles: `
    main { display: grid; align-content: start; gap: 24px; min-height: calc(100dvh - 68px); padding: 40px 0 48px }
    .shop { display: flex; align-items: center; gap: 12px; line-height: 1.375 }
    .shop .avatar { width: 48px; height: 48px; border-radius: 12px }
    .lead { margin-top: 8px }
    .board { display: grid; grid-template-columns: 300px minmax(0, 1fr) 320px }
    .board > section { padding: 24px }
    .board > section + section { border-left: 1px solid var(--line) }
    .board h2 { margin-bottom: 16px }
    .services { display: grid; align-content: start; gap: 8px }
    .services h2 { margin-bottom: 8px }
    .services .choice { display: grid; grid-template-columns: 1fr auto; gap: 0 12px; padding: 12px 16px }
    .price { font-weight: 600 }
    .length { opacity: .8 }
    .hours { max-height: 440px; overflow-y: auto; scrollbar-width: thin }
    .hours .bone { height: 200px }
    .dock { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 24px; min-height: 120px; padding: 24px; border-top: 1px solid var(--line) }
    .when { display: none }
    .details { display: grid; grid-template-columns: minmax(0, 1fr) 380px; align-items: start; gap: 24px }
    .details form { display: grid; align-content: start; gap: 32px; padding: 40px }
    .details aside { display: grid; align-content: start; gap: 24px; padding: 32px }
    .wrong { color: var(--danger); font-weight: 600 }
    .wrong:empty { display: none }
    .back { display: inline-flex; align-items: center; justify-self: start; gap: 4px; min-height: 44px; margin: -12px 0 -16px -4px; font-size: var(--text-sm); font-weight: 600; text-decoration: none }
    .back:hover { text-decoration: underline }
    dl { display: grid; gap: 12px; font-size: var(--text-sm) }
    dl div { display: flex; justify-content: space-between; gap: 16px }
    dt { color: var(--quiet) }
    dd { font-weight: 600; text-align: right }
    .total { display: flex; align-items: baseline; justify-content: space-between; padding-top: 16px; border-top: 1px solid var(--line); font-size: var(--text-xl); font-weight: 600; line-height: 1.33 }
    .solo { width: 100%; max-width: 560px; margin-block: 0 }
    .ok { display: grid; place-content: center; width: 56px; height: 56px; border-radius: 50%; background: var(--good-soft); color: var(--good) }
    .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px }
    .two .btn { padding: 8px 12px; font-size: var(--text-sm) }
    .solo section { display: grid; justify-items: start; gap: 12px; padding-top: 24px; border-top: 1px solid var(--line) }
    .link { display: flex; gap: 8px; width: 100% }
    .link .input { min-height: 44px; font-size: var(--text-sm); text-overflow: ellipsis }
    .link .btn { flex: none }
    .solo section a { display: inline-flex; align-items: center; min-height: 44px }
    @media (min-width: 900px) and (max-width: 1099px) { .board { grid-template-columns: 1fr 1fr } .hours { grid-column: 1 / -1; border-top: 1px solid var(--line) } .board > .hours { border-left: 0 } }
    @media (max-width: 899px) {
      main { align-content: start; gap: 16px; padding: 8px 0 24px }
      .services .choice { grid-template-columns: 1fr auto 64px; align-items: center; min-height: 52px; padding: 0 16px }
      .length { order: -1 }
      .services strong { order: -2 }
      .price { text-align: right }
      .board { display: block; overflow: clip }
      .board > section { padding: 20px 16px }
      .board > section + section { border: 0; border-top: 1px solid var(--line) }
      .hours { max-height: none }
      .dock { position: sticky; bottom: 0; z-index: 2; display: grid; grid-template-columns: 1fr; gap: 8px; min-height: 0; padding: 12px 16px 16px; background: var(--surface) }
      .dock nr-ruler { display: none }
      .when { display: block; font-weight: 600; text-align: center }
      .details { grid-template-columns: 1fr; gap: 16px }
      .details form { gap: 20px; padding: 12px 20px 24px }
      .back { margin-block: 0 -8px }
      .details aside { order: -1; gap: 20px; padding: 20px }
      .details aside h2, .details aside nr-ruler { display: none }
    }
    @media (max-width: 420px) { .two { grid-template-columns: 1fr } }`,
})
export class Book {
  private readonly shops = inject(Shops);
  private readonly appointments = inject(Appointments);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);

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
  protected readonly nameProblem = signal('');
  protected readonly phoneProblem = signal('');
  private readonly nameField = viewChild<ElementRef<HTMLInputElement>>('nameField');
  private readonly phoneField = viewChild<ElementRef<HTMLInputElement>>('phoneField');
  protected readonly busy = signal(false);
  protected readonly copied = signal(false);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  protected readonly t = t;
  /** Hidden from people. Only a bot fills it in. */
  protected website = '';
  protected name = '';
  protected phone = '';

  protected readonly wide = wideScreen();
  protected readonly today = computed(() => nowIn(this.shop()!.profile.timeZone).date);
  protected readonly last = computed(() => addDays(this.today(), DAYS_AHEAD));
  protected readonly days = computed(() => (this.shop() ? openDays(this.today(), this.shop()!.hours) : []));
  protected readonly enabled = computed(() => {
    const hours = this.shop()!.hours;
    return (day: LocalDate) => isOpen(day, hours);
  });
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
  /** Made only of the booking itself, so Angular can trust it. */
  protected readonly calendarLink = computed(() => {
    const done = this.confirmation();
    return done ? this.sanitizer.bypassSecurityTrustUrl(
      `data:text/calendar;charset=utf-8,${encodeURIComponent(calendarFile(done, this.shop()!.profile.timeZone))}`) : '';
  });
  /** Ignores the answer of an older choice that arrives late. */
  private request = 0;
  private firstView = true;

  protected readonly price = price;
  protected readonly duration = duration;
  protected readonly longDate = longDate;
  protected readonly shortTime = shortTime;
  protected readonly initials = initials;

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

  protected chooseService(service: OfferedService) {
    this.service.set(service);
    void this.loadTimes();
  }

  protected chooseDay(day: LocalDate) {
    this.date.set(day);
    void this.loadTimes();
  }

  protected async book() {
    if (this.busy()) return;
    this.nameProblem.set(this.name.trim() ? '' : t().book.nameMissing);
    this.phoneProblem.set(this.phone.replace(/\D/g, '').length >= 10 ? '' : t().problems.INVALID_PHONE);
    if (this.nameProblem()) return this.nameField()?.nativeElement.focus();
    if (this.phoneProblem()) return this.phoneField()?.nativeElement.focus();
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
