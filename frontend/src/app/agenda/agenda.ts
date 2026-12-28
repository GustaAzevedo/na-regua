import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { OwnerHeader } from '../account/owner-header';
import { t } from '../shared/language';
import { price } from '../shared/money';
import { problemCode, problemText } from '../shared/problem';
import { Mark, Ruler } from '../shared/ruler';
import { addDays, duration, LocalDate, longDate, minutes, nowIn, shortTime } from '../shared/time';
import { Shop } from '../shop/shop';
import { Shops } from '../shop/shops';
import { Appointment, Day, dayRange, Days, endOf, nextUp, startOf } from './day';

/** 15 minutes. Leaves at least 24 px to tap on the shortest appointment. */
const STEP = 28;

@Component({
  selector: 'nr-agenda',
  imports: [OwnerHeader, Ruler],
  template: `
    <nr-owner-header [shop]="shop()?.profile?.name" />
    <main class="wide">
      @if (day(); as current) {
        <h1 aria-live="polite">{{ longDate(current.date) }}</h1>
        <div class="actions">
          <button type="button" class="btn second" (click)="move(-1)">{{ t().agenda.previous }}</button>
          <button type="button" class="btn second" (click)="load(null)">{{ t().agenda.today }}</button>
          <button type="button" class="btn second" (click)="move(1)">{{ t().agenda.next }}</button>
        </div>
      }
      @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
      @if (day() && range(); as r) {
        <div class="board">
          <aside aria-live="polite">
            @if (selected(); as one) {
              <p><strong>{{ label(one) }}</strong></p>
              <h2>{{ one.customerName }}, {{ shortTime(one.startsAt) }}</h2>
              <p>{{ one.service }}, {{ duration(endOf(one) - startOf(one)) }}, {{ price(one.priceCents) }}<br>
                <a [href]="'tel:' + one.customerPhone">{{ phone(one.customerPhone) }}</a></p>
              @if (one.status === 'BOOKED') {
                <div class="actions">
                  <button type="button" class="btn" [disabled]="busy() || !started(one)" (click)="complete(one)">{{ t().agenda.complete }}</button>
                  @if (confirming()) {
                    <button type="button" class="btn danger" [disabled]="busy()" (click)="cancel(one)">{{ t().agenda.confirm }}</button>
                    <button type="button" class="btn second" #keep (click)="ask(false)">{{ t().agenda.keep }}</button>
                  } @else { <button type="button" class="btn second" #cancelButton (click)="ask(true)">{{ t().agenda.cancel }}</button> }
                </div>
                @if (!started(one)) { <p>{{ t().agenda.from(shortTime(one.startsAt)) }}</p> }
              }
            } @else {
              <h2>{{ t().agenda.none }}</h2>
              <p>{{ t().agenda.noneAbout }}</p>
            }
          </aside>
          <div class="day">
            <nr-ruler [vertical]="true" [from]="r.from" [to]="r.to" [step]="step" [marks]="marks()" />
            <ul [style.height.px]="((r.to - r.from) / 15) * step">
              @for (one of active(); track one.id) {
                <li [style.top.px]="((startOf(one) - r.from) / 15) * step" [style.height.px]="((endOf(one) - startOf(one)) / 15) * step">
                  <button type="button" [attr.aria-pressed]="one.id === selected()?.id" [class.done]="one.status === 'COMPLETED'" (click)="select(one)">
                    <span>{{ shortTime(one.startsAt) }}</span> {{ one.customerName }}, {{ one.service.toLowerCase() }}{{ one.status === 'COMPLETED' ? t().agenda.doneMark : '' }}</button>
                </li>
              }
            </ul>
          </div>
        </div>
      }
    </main>`,
  styles: `
    .actions { display: flex; flex-wrap: wrap; gap: 12px }
    h1 + .actions { margin-top: 24px }
    .board { display: grid; grid-template-columns: minmax(0, 732px) minmax(0, 1fr); gap: 40px clamp(32px, 6vw, 84px); margin-top: 32px }
    .day { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 16px; grid-row: 1 }
    aside { display: grid; gap: 14px; align-content: start; grid-column: 2; grid-row: 1 }
    @media (min-width: 861px) { aside { position: sticky; top: 24px; align-self: start } }
    ul { position: relative; margin: 0; padding: 0; list-style: none }
    li { position: absolute; inset-inline: 0; padding-block: 2px }
    li button { width: 100%; height: 100%; padding: 0 16px; border: 0; border-radius: 4px; background: var(--naregua-ruler); color: inherit; font: inherit; font-size: 16px; line-height: 1; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer }
    li button:hover { background: var(--hover) }
    li button[aria-pressed=true] { background: var(--naregua-ink); color: var(--naregua-ruler) }
    li span { display: inline-block; width: 52px }
    .done:not([aria-pressed=true]) { background: none; box-shadow: inset 0 0 0 1px var(--naregua-taken) }
    @media (max-width: 560px) { h1 + .actions { gap: 8px } h1 + .actions .btn { flex: 1; padding: 0 10px } }
    @media (max-width: 860px) { .board { grid-template-columns: minmax(0, 1fr) } aside, .day { grid-column: 1; grid-row: auto } }`,
})
export class Agenda {
  private readonly days = inject(Days);
  private readonly shops = inject(Shops);
  private readonly router = inject(Router);

  protected readonly shop = signal<Shop | null>(null);
  protected readonly day = signal<Day | null>(null);
  protected readonly problem = signal('');
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);
  private readonly picked = signal<string | null>(null);
  private readonly now = signal({ date: '', time: '00:00' });
  private readonly injector = inject(Injector);
  private readonly keep = viewChild<ElementRef<HTMLElement>>('keep');
  private readonly cancelButton = viewChild<ElementRef<HTMLElement>>('cancelButton');
  private request = 0;

  protected readonly active = computed(() => this.day()?.appointments.filter((one) => one.status !== 'CANCELED') ?? []);
  protected readonly range = computed(() => {
    const day = this.day();
    return day ? dayRange(day.date, this.shop()?.hours ?? [], this.active()) : null;
  });
  protected readonly selected = computed(() => {
    const day = this.day();
    return day ? (this.active().find((one) => one.id === this.picked()) ?? nextUp(day, this.now())) : null;
  });
  protected readonly marks = computed<Mark[]>(() => this.active().map((one) => (
    { start: startOf(one), end: endOf(one), kind: one.id === this.selected()?.id ? 'chosen' : 'taken' })));

  protected readonly t = t;
  protected readonly step = STEP;
  protected readonly startOf = startOf;
  protected readonly endOf = endOf;
  protected readonly shortTime = shortTime;
  protected readonly longDate = longDate;
  protected readonly duration = duration;
  protected readonly price = price;

  constructor() {
    void this.start();
    // New bookings show up without reloading the page.
    const timer = setInterval(() => {
      if (!document.hidden && !this.busy() && this.day()) void this.load(this.day()!.date, true);
    }, 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected label(one: Appointment): string {
    if (one.status === 'COMPLETED') return t().agenda.done;
    const day = this.day();
    if (day && nextUp(day, this.now())?.id !== one.id) return t().agenda.booked;
    return this.started(one) ? t().agenda.now : t().agenda.upNext;
  }

  protected started(one: Appointment): boolean {
    const { date, time } = this.now();
    const day = one.startsAt.slice(0, 10);
    return day < date || (day === date && startOf(one) <= minutes(time));
  }

  protected phone(digits: string): string {
    return digits.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
  }

  protected ask(open: boolean) {
    this.confirming.set(open);
    // The pressed button is replaced, so the focus goes to the safe choice.
    afterNextRender(() => (open ? this.keep() : this.cancelButton())?.nativeElement.focus(), { injector: this.injector });
  }

  protected select(one: Appointment) {
    this.picked.set(one.id);
    this.confirming.set(false);
  }

  protected move(days: number) {
    return this.load(addDays(this.day()!.date, days));
  }

  protected complete(one: Appointment) {
    return this.change(() => firstValueFrom(this.days.complete(one.id)));
  }

  protected cancel(one: Appointment) {
    return this.change(() => firstValueFrom(this.days.cancel(one.id)));
  }

  protected async load(date: LocalDate | null, quiet = false) {
    const request = ++this.request;
    try {
      const day = await firstValueFrom(this.days.get(date ?? undefined));
      if (request !== this.request) return;
      this.now.set(nowIn(this.shop()!.profile.timeZone));
      if (!quiet) {
        this.picked.set(null);
        this.confirming.set(false);
      }
      this.day.set(day);
      this.problem.set('');
    } catch (error) {
      if (request === this.request) this.failed(error);
    }
  }

  private async start() {
    try {
      this.shop.set(await firstValueFrom(this.shops.mine()));
      await this.load(null);
    } catch (error) {
      if (problemCode(error) === 'SHOP_NOT_FOUND') void this.router.navigateByUrl('/settings');
      else this.failed(error);
    }
  }

  private async change(action: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await action();
      await this.load(this.day()!.date);
    } catch (error) {
      await this.load(this.day()!.date);
      this.failed(error);
    } finally {
      this.busy.set(false);
    }
  }

  private failed(error: unknown) {
    if ((error as { status?: number }).status === 401) void this.router.navigateByUrl('/sign-in');
    else this.problem.set(problemText(error));
  }
}
