import { Component, computed, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { DatePicker } from '../../ui/date-picker';
import { focusLater } from '../../ui/focus';
import { Icon, IconName } from '../../ui/icon';
import { OwnerShell } from '../account/owner-shell';
import { t } from '../shared/language';
import { problemCode, problemText } from '../shared/problem';
import { wideScreen } from '../shared/screen';
import { addDays, addMonths, datesFrom, LocalDate, longDate, monthTitle, monthWeeks, nowIn, shortDate, shortTime, startOfWeek } from '../shared/time';
import { Shop } from '../shop/shop';
import { Shops } from '../shop/shops';
import { BookingPanel, Subject } from './booking-panel';
import { Appointment, dateOf, Days, freeStarts, initials, nextUp, Now, started } from './day';
import { MonthGrid } from './month-grid';
import { Slot, TimeGrid } from './time-grid';

const VIEWS = ['day', 'week', 'month'] as const;
type View = (typeof VIEWS)[number];

@Component({
  selector: 'nr-agenda',
  imports: [BookingPanel, DatePicker, Icon, MonthGrid, OwnerShell, TimeGrid],
  template: `
    <nr-owner-shell [shop]="shop()?.profile">
      <ng-container side>
        @if (now(); as now) {
          <ui-date-picker [value]="day()" (valueChange)="go({ date: $event })" [today]="now.date" [busy]="busyDays()" />
          @if (upNext(); as one) {
            <button type="button" class="next" (click)="subject.set({ one })">
              <span class="pill">{{ started(one, now) ? t().agenda.now : t().agenda.upNext }}</span>
              <span class="avatar" aria-hidden="true">{{ initials(one.customerName) }}</span>
              <span><strong>{{ one.customerName }}</strong><br><span class="quiet num">{{ shortTime(one.startsAt) }}, {{ one.service }}</span></span>
            </button>
          }
        }
      </ng-container>

      <header>
        <h1 aria-live="polite" tabindex="-1">{{ title() }}</h1>
        <div class="moves" [class.lone]="view() === 'day'">
          <button type="button" class="btn soft" (click)="go({ date: undefined })">{{ t().agenda.today }}</button>
          <button type="button" class="icon-btn" [attr.aria-label]="t().agenda.previous[view()]" (click)="step(-1)"><ui-icon name="chevronLeft" /></button>
          <button type="button" class="icon-btn" [attr.aria-label]="t().agenda.next[view()]" (click)="step(1)"><ui-icon name="chevronRight" /></button>
        </div>
        <div class="segmented" role="group" [attr.aria-label]="t().agenda.view">
          @for (option of views(); track option) { <button type="button" [attr.aria-pressed]="option === view()" (click)="go({ view: option })">{{ t().agenda.views[option] }}</button> }
        </div>
        <button type="button" class="btn new" [disabled]="!shop()?.services?.length" (click)="create()"><ui-icon name="plus" /><span>{{ t().agenda.new }}</span></button>
      </header>
      @if (problem()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }

      @if (now() && view() === 'day') {
        <ui-date-picker class="strip" [compact]="true" [value]="day()" (valueChange)="go({ date: $event })" [today]="now()!.date" [busy]="busyDays()" />
      }
      <div class="card board">
        @if (shop() && now() && loaded()) {
          @if (view() === 'month') {
            <nr-month-grid [shop]="shop()!" [date]="day()" [appointments]="active()" [now]="now()!" (opened)="openDay($event)" />
          } @else {
            @if (!shop()!.hours.length) {
              <div class="empty"><ui-icon name="clock" /><h2>{{ t().agenda.setUp }}</h2><p class="quiet">{{ t().agenda.setUpAbout }}</p><button type="button" class="btn" (click)="settings()">{{ t().menu.settings }}</button></div>
            } @else {
              <nr-time-grid [shop]="shop()!" [days]="days()" [appointments]="active()" [now]="now()!" (picked)="subject.set({ one: $event })"
                            (opened)="openDay($event)" (created)="create($event)" (moved)="subject.set({ one: $event.one, moveTo: $event })" (refused)="say(t().agenda.refused, 'warning')" />
            }
          }
        } @else if (!problem()) { <div class="bones">@for (i of [1, 2, 3, 4, 5]; track i) { <div class="bone"></div> }</div> }
      </div>
      <p class="toast" role="status">@if (said(); as one) { <span><ui-icon [name]="one.icon" />{{ one.text }}</span> }</p>
      @if (subject(); as about) {
        <nr-booking-panel [shop]="shop()!" [now]="now()!" [subject]="about" (closed)="subject.set(null)" (changed)="saved($event)" />
      }
    </nr-owner-shell>`,
  styles: `
    :host { display: block }
    header { display: flex; align-items: center; gap: 16px; padding: 20px 0 16px }
    h1 { font-size: var(--text-xl); line-height: 1.33; margin-right: auto }
    .moves { display: flex; align-items: center; gap: 4px }
    .board { flex: 1; min-height: 0; display: grid; overflow: hidden }
    .bones { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; padding: 24px }
    .next { display: grid; grid-template-columns: 40px 1fr; gap: 12px; align-items: center; margin-top: 16px; padding: 16px; border: 0; border-radius: var(--radius); background: var(--surface); box-shadow: var(--shadow-1); font-size: var(--text-sm); line-height: 20px; text-align: left; transition: box-shadow var(--fast) }
    .next:hover { box-shadow: var(--shadow-2) }
    .next .pill { grid-column: 1 / -1; justify-self: start }
    .strip { display: none }
    .toast { position: fixed; left: 50%; bottom: 32px; z-index: 9; translate: -50% }
    .toast span { display: flex; align-items: center; gap: 8px; padding: 12px 20px; border-radius: var(--radius); background: var(--accent); color: var(--on-accent); font-size: var(--text-sm); font-weight: 600; box-shadow: var(--shadow-3) }
    @media (max-width: 899px) {
      header { flex-wrap: wrap; gap: 8px 12px; padding: 12px 0 8px }
      .segmented { flex: 1; order: 3 }
      .segmented button { flex: 1; min-width: 44px; padding: 0 8px }
      .strip { display: block; margin-bottom: 8px }
      .lone .icon-btn { display: none }
      .new { position: fixed; right: 16px; bottom: 88px; z-index: 5; width: 56px; height: 56px; padding: 0; border-radius: 20px; box-shadow: var(--shadow-3) }
      .new span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) }
      .toast { bottom: 96px; width: max-content; max-width: calc(100% - 32px) }
    }
    @media (max-width: 560px) { h1 { flex: 1 0 100% } }`,
})
export class Agenda {
  /** Both come from the address, so the back button and a refresh keep the place. */
  readonly viewAsked = input<string>(undefined, { alias: 'view' });
  readonly dateAsked = input<string>(undefined, { alias: 'date' });

  private readonly api = inject(Days);
  private readonly shops = inject(Shops);
  private readonly router = inject(Router);
  private request = 0;

  protected readonly shop = signal<Shop | null>(null);
  protected readonly now = signal<Now | null>(null);
  protected readonly loaded = signal<Appointment[] | null>(null);
  protected readonly problem = signal('');
  protected readonly subject = signal<Subject | null>(null);
  protected readonly said = signal<{ text: string; icon: IconName } | null>(null);
  private readonly later = focusLater();
  private readonly wide = wideScreen();

  /** Seven columns don't fit a phone. */
  protected readonly views = computed<View[]>(() => (this.wide() ? [...VIEWS] : ['day', 'month']));
  protected readonly view = computed<View>(() => this.views().find((view) => view === this.viewAsked()) ?? (this.wide() ? 'week' : 'day'));
  protected readonly day = computed<LocalDate>(() => {
    const asked = this.dateAsked() ?? '';
    return /^\d{4}-\d\d-\d\d$/.test(asked) && !Number.isNaN(Date.parse(asked)) ? asked : this.now()?.date ?? '';
  });
  protected readonly days = computed(() => (this.view() === 'week' ? datesFrom(startOfWeek(this.day()), 7) : [this.day()]));
  /** The day view asks for its week too, to mark the days in the strip. */
  private readonly period = computed(() => {
    if (!this.day()) return null;
    if (this.view() !== 'month') return { first: startOfWeek(this.day()), count: 7 };
    const weeks = monthWeeks(this.day());
    return { first: weeks[0]![0]!, count: weeks.length * 7 };
  }, { equal: (a, b) => a?.first === b?.first && a?.count === b?.count });

  private readonly everyone = computed(() => (this.loaded() ?? []).filter((one) => one.status !== 'CANCELED'));
  protected readonly active = computed(() => (this.view() === 'month' ? this.everyone() : this.everyone().filter((one) => this.days().includes(dateOf(one)))));
  protected readonly busyDays = computed(() => new Set(this.everyone().map(dateOf)));
  protected readonly upNext = computed(() => {
    const now = this.now();
    return now ? nextUp({ date: now.date, appointments: this.everyone().filter((one) => dateOf(one) === now.date) }, now) : null;
  });
  protected readonly title = computed(() => {
    if (!this.day()) return t().titles.agenda;
    if (this.view() === 'month') return monthTitle(this.day());
    if (this.view() === 'day') return longDate(this.day());
    return t().agenda.weekOf(shortDate(this.days()[0]!), shortDate(this.days()[6]!));
  });

  protected readonly t = t;
  protected readonly started = started;
  protected readonly initials = initials;
  protected readonly shortTime = shortTime;

  constructor() {
    void this.start();
    effect(() => {
      const period = this.period();
      if (period && this.shop()) untracked(() => { this.loaded.set(null); void this.load(); });
    });
    // New bookings show up without reloading the page.
    const timer = setInterval(() => {
      if (!document.hidden && this.shop()) void this.load();
    }, 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected go(to: { view?: View; date?: LocalDate }) {
    return this.router.navigate([], { queryParams: to, queryParamsHandling: 'merge' });
  }

  protected step(way: 1 | -1) {
    const day = this.day();
    return this.go({ date: this.view() === 'month' ? addMonths(day, way) : addDays(day, this.view() === 'week' ? way * 7 : way) });
  }

  /** Without a chosen time, suggests the next free one, from the day on screen on. */
  protected create(slot?: Slot) {
    const now = this.now()!;
    if (slot) return this.subject.set({ one: null, ...slot });
    const length = this.shop()!.services[0]!.durationMinutes;
    const first = this.day() < now.date ? now.date : this.day();
    const suggestions = datesFrom(first, 7).filter((date) => this.covers(date))
      .map((date) => ({ date, time: freeStarts(date, this.shop()!.hours, this.everyone(), length, now)[0] ?? '' }));
    this.subject.set({ one: null, ...(suggestions.find((one) => one.time) ?? { date: first, time: '' }) });
  }

  /** Only the days already loaded can be judged. */
  private covers(date: LocalDate): boolean {
    const { first, count } = this.period()!;
    return date >= first && date < addDays(first, count);
  }

  protected saved(text: string) {
    this.say(text, 'check');
    // The booking that had the focus may be gone from the screen.
    void this.load().then(() => setTimeout(() => {
      if (document.activeElement === document.body) this.later('h1');
    }));
  }

  protected say(text: string, icon: IconName) {
    const said = { text, icon };
    this.said.set(said);
    setTimeout(() => this.said.update((one) => (one === said ? null : one)), 5000);
  }

  protected openDay(date: LocalDate) {
    void this.go({ view: 'day', date });
    this.later('h1');
  }

  protected settings() {
    return this.router.navigateByUrl('/settings');
  }

  private async load() {
    const request = ++this.request;
    const { first, count } = this.period()!;
    try {
      const { appointments } = await firstValueFrom(this.api.get(first, count));
      if (request !== this.request) return;
      this.now.set(nowIn(this.shop()!.profile.timeZone));
      this.loaded.set(appointments);
      this.problem.set('');
    } catch (error) {
      if (request === this.request) this.failed(error);
    }
  }

  private async start() {
    try {
      const shop = await firstValueFrom(this.shops.mine());
      this.now.set(nowIn(shop.profile.timeZone));
      this.shop.set(shop);
    } catch (error) {
      if (problemCode(error) === 'SHOP_NOT_FOUND') void this.settings();
      else this.failed(error);
    }
  }

  private failed(error: unknown) {
    if ((error as { status?: number }).status === 401) void this.router.navigateByUrl('/sign-in');
    else this.problem.set(problemText(error));
  }
}
