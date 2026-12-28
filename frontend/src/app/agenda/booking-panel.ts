import { Component, computed, effect, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { DatePicker } from '../../ui/date-picker';
import { focusLater } from '../../ui/focus';
import { Icon } from '../../ui/icon';
import { Panel } from '../../ui/panel';
import { Appointments } from '../booking/appointments';
import { DAYS_AHEAD, isOpen } from '../booking/calendar';
import { TimeChoice } from '../booking/time-choice';
import { t } from '../shared/language';
import { price } from '../shared/money';
import { problemText } from '../shared/problem';
import { addDays, duration, LocalDate, LocalTime, longDate, minutes, shortTime } from '../shared/time';
import { OfferedService, Shop } from '../shop/shop';
import { Appointment, dateOf, Days, endOf, freeStarts, initials, Now, phoneText, started, startOf, toneOf } from './day';

/** What the panel is about: a booking to look at, or a time for a new one. */
export type Subject = { one: Appointment; moveTo?: { date: LocalDate; time: LocalTime } } | { one: null; date: LocalDate; time: LocalTime };

@Component({
  selector: 'nr-booking-panel',
  imports: [DatePicker, FormsModule, Icon, Panel, TimeChoice],
  template: `
    <ui-panel [heading]="heading()" [closeLabel]="t().close" (closed)="closed.emit()">
      @if (problem() && !saving()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
      @if (subject().one; as one) {
        <div class="who">
          <span class="avatar" aria-hidden="true">{{ initials(one.customerName) }}</span>
          <p><strong>{{ one.customerName }}</strong><br><span class="quiet small num">{{ phoneText(one.customerPhone) }}</span></p>
          <a class="btn soft" [href]="'tel:' + one.customerPhone"><ui-icon name="phone" />{{ t().agenda.call }}</a>
        </div>
        <dl>
          <div><dt><ui-icon name="calendar" /><span class="sr">{{ t().book.day }}</span></dt><dd>{{ longDate(dateOf(one)) }}<br><span class="quiet num">{{ shortTime(one.startsAt) }} {{ t().settings.to }} {{ shortTime(one.endsAt) }}</span></dd></div>
          <div><dt><ui-icon name="scissors" /><span class="sr">{{ t().book.service }}</span></dt><dd>{{ one.service }}<br><span class="quiet num">{{ duration(endOf(one) - startOf(one)) }}, {{ price(one.priceCents) }}</span></dd></div>
        </dl>
        @switch (mode()) {
          @case ('look') {
            @if (one.status === 'BOOKED') {
              <div class="stack">
                @if (started(one, now())) { <button type="button" class="btn large" [attr.aria-disabled]="busy() || null" (click)="complete(one)"><ui-icon name="check" />{{ t().agenda.complete }}</button> }
                @else { <p class="quiet small">{{ t().agenda.from(shortTime(one.startsAt)) }}</p> }
                <button type="button" class="btn soft large" (click)="show('move')"><ui-icon name="move" />{{ t().agenda.change }}</button>
                <button type="button" class="btn ghost large cancel" (click)="show('cancel')">{{ t().agenda.cancel }}</button>
              </div>
            } @else { <p class="pill good"><ui-icon name="check" />{{ t().agenda.done }}</p> }
          }
          @case ('cancel') {
            <div class="stack">
              <p>{{ t().agenda.sure(one.customerName) }}</p>
              <button type="button" class="btn large" (click)="show('look')">{{ t().agenda.keep }}</button>
              <button type="button" class="btn danger large" [attr.aria-disabled]="busy() || null" (click)="cancel(one)">{{ t().agenda.confirm }}</button>
            </div>
          }
        }
      }
      @if (mode() === 'move' || !subject().one) {
        <form (ngSubmit)="save()">
          @if (!subject().one) {
            <fieldset>
              <legend>{{ t().book.service }}</legend>
              @for (option of shop().services; track option.id) {
                <button type="button" class="choice service" [attr.aria-pressed]="option.id === service()?.id" (click)="service.set(option)">
                  <i [style.background]="'var(--tone-' + tone(option.name) + '-bar)'"></i><strong>{{ option.name }}</strong><span class="num">{{ duration(option.durationMinutes) }}</span></button>
              }
            </fieldset>
          }
          <ui-date-picker [compact]="true" [label]="t().book.day" [(value)]="date" [today]="now().date" [min]="now().date" [max]="last()" [enabled]="enabled()" />
          @if (times(); as options) {
            <p class="sr" role="status">{{ t().book.free(options.length) }}</p>
            @if (options.length) { <nr-time-choice [times]="options" [(value)]="time" /> }
            @else { <p class="quiet">{{ t().book.full }}</p> }
          } @else { <div class="bone"></div> }
          @if (!subject().one) {
            <label class="field">{{ t().agenda.customer }} <input class="input" name="name" autocomplete="off" [(ngModel)]="name" required maxlength="80" [attr.aria-invalid]="!!nameProblem()" aria-describedby="name-problem">
              <small id="name-problem" class="wrong" role="alert">{{ nameProblem() }}</small></label>
            <label class="field">{{ t().book.phone }} <input class="input" name="phone" type="tel" autocomplete="off" [(ngModel)]="phone" required [placeholder]="t().book.phoneExample" [attr.aria-invalid]="!!phoneProblem()" aria-describedby="phone-problem">
              <small id="phone-problem" class="wrong" role="alert">{{ phoneProblem() }}</small></label>
            <p class="quiet small">{{ t().agenda.notNotified }}</p>
          } @else { <p class="quiet small">{{ t().agenda.notTold }}</p> }
          <div class="save">@if (problem()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
            <button class="btn large wide" [attr.aria-disabled]="busy() || !ready() || null">{{ ready() ? t().agenda.saveAt(longDate(date()), time()) : t().agenda.chooseTime }}</button></div>
        </form>
      }
    </ui-panel>`,
  styles: `
    .alert { margin-bottom: 16px }
    .who { display: flex; align-items: center; gap: 12px }
    .who p { margin-right: auto }
    .avatar { width: 48px; height: 48px; font-size: var(--text-md) }
    dl { display: grid; gap: 16px; margin: 24px 0; padding: 20px 0; border-block: 1px solid var(--line) }
    dl div { display: flex; gap: 16px }
    dl ui-icon { margin-top: 4px; color: var(--quiet) }
    .stack { display: grid; gap: 12px }
    .cancel { color: var(--danger) }
    form { display: grid; gap: 24px }
    fieldset { display: grid; gap: 8px }
    legend { margin-bottom: 8px; padding: 0; font-size: var(--text-sm); font-weight: 600 }
    .service { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 16px; font-size: var(--text-sm) }
    .service strong { margin-right: auto }
    .service i { flex: none; width: 12px; height: 12px; border-radius: 50% }
    .bone { height: 180px }
    .wrong { color: var(--danger); font-weight: 600 }
    .wrong:empty { display: none }
    .save { position: sticky; bottom: -24px; margin: 0 -24px -24px; padding: 16px 24px 24px; border-top: 1px solid var(--line); background: var(--surface) }`,
})
export class BookingPanel {
  readonly shop = input.required<Shop>();
  readonly now = input.required<Now>();
  readonly subject = input.required<Subject>();
  readonly closed = output<void>();
  /** Something was saved. Carries the sentence that says it. */
  readonly changed = output<string>();

  private readonly days = inject(Days);
  private readonly appointments = inject(Appointments);
  private readonly panel = viewChild.required(Panel);

  private readonly later = focusLater();
  protected readonly mode = linkedSignal<'look' | 'move' | 'cancel'>(() => {
    const subject = this.subject();
    return subject.one && subject.moveTo ? 'move' : 'look';
  });
  protected readonly service = linkedSignal<OfferedService | null>(() => this.shop().services[0] ?? null);
  protected readonly date = linkedSignal<LocalDate>(() => {
    const subject = this.subject();
    if (!subject.one) return subject.date;
    const own = subject.moveTo?.date ?? dateOf(subject.one);
    return own < this.now().date ? this.now().date : own;
  });
  protected readonly time = linkedSignal<LocalTime>(() => {
    const subject = this.subject();
    return subject.one ? subject.moveTo?.time ?? shortTime(subject.one.startsAt) : subject.time;
  });
  protected name = '';
  protected phone = '';
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly nameProblem = signal('');
  protected readonly phoneProblem = signal('');
  /** The form shows its problems next to its button, the rest shows them on top. */
  protected readonly saving = computed(() => this.mode() === 'move' || !this.subject().one);
  private readonly loaded = signal<{ date: LocalDate; appointments: Appointment[] } | null>(null);

  protected readonly heading = computed(() => {
    if (!this.subject().one) return t().agenda.new;
    return this.mode() === 'move' ? t().agenda.change : this.mode() === 'cancel' ? t().agenda.cancel : t().agenda.details;
  });
  protected readonly last = computed(() => addDays(this.now().date, DAYS_AHEAD));
  protected readonly enabled = computed(() => {
    const hours = this.shop().hours;
    return (day: LocalDate) => isOpen(day, hours);
  });
  private readonly length = computed(() => {
    const one = this.subject().one;
    return one ? endOf(one) - startOf(one) : this.service()?.durationMinutes ?? 0;
  });
  protected readonly times = computed(() => {
    const loaded = this.loaded();
    if (loaded?.date !== this.date()) return null;
    return freeStarts(loaded.date, this.shop().hours, loaded.appointments, this.length(), this.now(), this.subject().one?.id);
  });
  /** A time that no longer fits, after a change of day or service, can't be saved. */
  protected readonly ready = computed(() => {
    const one = this.subject().one;
    const same = one && dateOf(one) === this.date() && startOf(one) === minutes(this.time() || '00:00');
    return !same && !!this.times()?.includes(this.time());
  });

  protected readonly t = t;
  protected readonly price = price;
  protected readonly dateOf = dateOf;
  protected readonly startOf = startOf;
  protected readonly endOf = endOf;
  protected readonly started = started;
  protected readonly initials = initials;
  protected readonly duration = duration;
  protected readonly longDate = longDate;
  protected readonly shortTime = shortTime;
  protected readonly phoneText = phoneText;

  constructor() {
    effect(() => {
      if (this.mode() === 'move' || !this.subject().one) void this.load(this.date());
    });
  }

  /** The button that was clicked leaves the screen, so the focus goes to the title that says what changed. */
  protected show(mode: 'look' | 'move' | 'cancel') {
    this.mode.set(mode);
    this.later('#panel-title');
  }

  protected tone(service: string): number {
    return toneOf(service, this.shop().services);
  }

  protected complete(one: Appointment) {
    return this.run(() => this.days.complete(one.id), () => t().agenda.saidDone);
  }

  protected cancel(one: Appointment) {
    return this.run(() => this.days.cancel(one.id), () => t().agenda.saidCanceled);
  }

  protected async save() {
    if (this.busy() || !this.ready()) return;
    const one = this.subject().one;
    if (!one) {
      this.nameProblem.set(this.name.trim() ? '' : t().agenda.customerMissing);
      this.phoneProblem.set(this.phone.replace(/\D/g, '').length >= 10 ? '' : t().problems.INVALID_PHONE);
      if (this.nameProblem()) return this.later('[name=name]');
      if (this.phoneProblem()) return this.later('[name=phone]');
    }
    const [date, time] = [this.date(), this.time()];
    return this.run(
      () => one ? this.days.move(one.id, date, time) : this.appointments.book(this.shop().profile.slug, this.service()!.id, date, time, this.name, this.phone, ''),
      () => t().agenda.saidBooked(longDate(date), time));
  }

  private async load(date: LocalDate) {
    try {
      const { appointments } = await firstValueFrom(this.days.get(date));
      if (date === this.date()) this.loaded.set({ date, appointments });
    } catch (error) {
      this.problem.set(problemText(error));
    }
  }

  private async run(action: () => Observable<unknown>, said: () => string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      await firstValueFrom(action());
      this.changed.emit(said());
      this.panel().close();
    } catch (error) {
      this.problem.set(problemText(error));
      void this.load(this.date());
    } finally {
      this.busy.set(false);
    }
  }
}
