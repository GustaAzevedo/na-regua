import { afterNextRender, Component, computed, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { Icon } from '../../ui/icon';
import { t } from '../shared/language';
import { price } from '../shared/money';
import { clock, dayNumber, LocalDate, LocalTime, longDate, minutes, shortTime, shortWeekday } from '../shared/time';
import { Shop } from '../shop/shop';
import { Appointment, closedIn, dateOf, dayRange, endOf, freeStarts, Now, phoneText, startOf, toneOf } from './day';

/** Height of a quarter of an hour. The shortest appointment is still easy to click. */
const QUARTER = 24;

export interface Slot {
  date: LocalDate;
  time: LocalTime;
}

/**
 * Days side by side with the hours on a ruler. A click on a free time starts a booking and dragging moves one.
 * Both are shortcuts for a mouse: buttons outside the grid do the same with a keyboard or a finger.
 */
@Component({
  selector: 'nr-time-grid',
  imports: [Icon],
  template: `
    <div class="scroll" #scroll [style.--days]="days().length">
      <div class="head" [class.single]="days().length === 1">
        <span class="corner"></span>
        @for (day of days(); track day) {
          <button type="button" [class.today]="day === now().date" [attr.aria-label]="longDate(day)" (click)="opened.emit(day)">
            <span>{{ shortWeekday(day) }}</span><b class="num">{{ dayNumber(day) }}</b></button>
        }
      </div>
      <div class="body" [class.single-day]="days().length === 1" [style.height.px]="px(range().to)">
        <div class="hours" aria-hidden="true">
          @for (hour of hours(); track hour) { <span class="num" [style.top.px]="px(hour)">{{ clock(hour) }}</span> }
        </div>
        @for (day of days(); track day) {
          <section class="column" [attr.data-day]="day" [attr.aria-label]="longDate(day)" (pointermove)="point($event, day)" (pointerleave)="ghost.set(null)" (click)="create()">
            @for (gap of closed(day); track gap.from) {
              <span class="closed" [style.top.px]="px(gap.from)" [style.height.px]="px(gap.to) - px(gap.from)">{{ gap.pause ? t().agenda.break : px(gap.to) - px(gap.from) >= 48 ? t().agenda.closed : '' }}</span>
            }
            @if (ghost()?.date === day && !dragging()) {
              <span class="ghost num" [style.top.px]="px(ghost()!.start)"><ui-icon name="plus" />{{ clock(ghost()!.start) }}</span>
            }
            <ul>
              @for (one of on(day); track one.id) {
                <li [style.top.px]="px(startOf(one))" [style.height.px]="px(endOf(one)) - px(startOf(one))">
                  <button type="button" class="event" [class.done]="one.status === 'COMPLETED'" [class.lifted]="dragging()?.one?.id === one.id"
                          [style.--tone]="'var(--tone-' + tone(one) + ')'" [style.--ink]="'var(--tone-' + tone(one) + '-ink)'" [style.--bar]="'var(--tone-' + tone(one) + '-bar)'"
                          [attr.aria-label]="describe(one)" [attr.data-id]="one.id"
                          (click)="pick($event, one)" (pointerdown)="lift($event, one)" (pointermove)="drag($event)" (pointerup)="drop()" (pointercancel)="abort()" (keydown.escape)="abort()">
                    <strong>@if (one.status === 'COMPLETED') { <ui-icon name="check" /> }{{ one.customerName }}</strong>
                    <span class="num">{{ shortTime(one.startsAt) }}@if (endOf(one) - startOf(one) > 30) { {{ t().settings.to }} {{ shortTime(one.endsAt) }} }</span>
                    @if (endOf(one) - startOf(one) >= 45) { <span>{{ one.service }}</span> }
                    @if (days().length === 1) { <span class="side num"><strong>{{ price(one.priceCents) }}</strong>@if (endOf(one) - startOf(one) >= 45) { <span>{{ phoneText(one.customerPhone) }}</span> }</span> }
                  </button>
                </li>
              }
            </ul>
            @if (dragging(); as move) {
              @if (move.date === day) {
                <span class="landing num" [class.refused]="!move.fits" [style.top.px]="px(move.start)" [style.height.px]="px(endOf(move.one)) - px(startOf(move.one))">@if (!move.fits) { <ui-icon name="warning" /> }{{ clock(move.start) }}</span>
              }
            }
            @if (day === now().date && minutes(now().time) >= range().from && minutes(now().time) <= range().to) {
              <span class="now" aria-hidden="true" [style.top.px]="px(minutes(now().time))"></span>
            }
          </section>
        }
      </div>
    </div>`,
  styles: `
    :host { display: block; min-height: 0; overflow: hidden }
    .scroll { height: 100%; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent }
    .head, .body { display: grid; grid-template-columns: 64px repeat(var(--days), minmax(0, 1fr)) }
    .head { position: sticky; top: 0; z-index: 3; background: var(--surface); border-bottom: 1px solid var(--line) }
    .head.single { display: none }
    .head button { display: grid; justify-items: center; gap: 4px; padding: 12px 0 8px; border: 0; background: none; color: var(--quiet); font-size: var(--text-xs); font-weight: 600; line-height: 1.33; text-transform: capitalize }
    .head b { display: grid; place-content: center; width: 36px; height: 36px; border-radius: 50%; color: var(--text); font-size: var(--text-lg); font-weight: 600; transition: background-color var(--fast) }
    .head button:hover b { background: var(--sunken) }
    .head .today b { background: var(--accent); color: var(--on-accent) }
    .body { position: relative; margin-bottom: 16px }
    .hours { position: relative; color: var(--quiet); font-size: var(--text-xs); font-weight: 500;
      background:
        repeating-linear-gradient(var(--line-strong) 0 1px, transparent 1px 96px) right / 16px 100% no-repeat,
        repeating-linear-gradient(var(--line-strong) 0 1px, transparent 1px 24px) right / 8px 100% no-repeat }
    .hours span { position: absolute; left: 12px; line-height: 16px; translate: 0 4px }
    .column { position: relative; border-left: 1px solid var(--line); cursor: default;
      background: repeating-linear-gradient(var(--line) 0 1px, transparent 1px 96px) }
    .closed { position: absolute; inset-inline: 0; padding: 8px 12px; color: var(--quiet); font-size: var(--text-xs); font-weight: 500; line-height: 1.33;
      background: repeating-linear-gradient(-45deg, var(--sunken) 0 8px, color-mix(in srgb, var(--sunken) 50%, var(--surface)) 8px 16px); overflow: hidden; pointer-events: none }
    .ghost { position: absolute; inset-inline: 4px 8px; display: flex; align-items: center; gap: 4px; height: 44px; padding: 0 8px; border: 1.5px dashed var(--line-strong); border-radius: var(--radius-sm); color: var(--quiet); font-size: var(--text-xs); font-weight: 600; pointer-events: none }
    .ghost ui-icon { width: 16px; height: 16px }
    li { position: absolute; inset-inline: 4px 8px; padding-block: 1px }
    .event { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; padding: 4px 8px 4px 16px; border: 0; border-radius: var(--radius-sm); background: var(--tone); color: var(--ink); font-size: var(--text-xs); line-height: 16px; text-align: left; overflow: hidden; touch-action: manipulation; user-select: none; transition: box-shadow var(--fast), filter var(--fast) }
    .event::before { content: ""; position: absolute; inset: 4px auto 4px 4px; width: 4px; border-radius: 2px; background: var(--bar) }
    .event:hover { box-shadow: var(--shadow-2) }
    .event strong { display: flex; align-items: center; gap: 4px; flex: none; font-size: var(--text-sm); line-height: 20px }
    .event strong ui-icon { width: 16px; height: 16px }
    .event > * { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; flex: none }
    /* The line of now passes behind the words. */
    .event > :not(.side) { position: relative; z-index: 2; align-self: flex-start; max-width: 100%; background: inherit }
    .side { position: absolute; right: 16px; top: 4px; z-index: 2; display: grid; justify-items: end; padding-left: 8px; background: inherit }
    .single-day strong { font-size: var(--text-md) }
    .done { background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); color: var(--quiet) }
    .lifted { opacity: .4 }
    li[style*="height: 24px"] .event { padding-block: 0 }
    li[style*="height: 24px"] .event { flex-direction: row; align-items: center; gap: 8px }
    .landing { display: flex; align-items: flex-start; gap: 4px; position: absolute; inset-inline: 4px 8px; padding: 4px 12px; border-radius: var(--radius-sm); background: var(--accent); color: var(--on-accent); font-size: var(--text-sm); font-weight: 600; box-shadow: var(--shadow-2); pointer-events: none; z-index: 2 }
    .landing ui-icon { width: 20px; height: 20px }
    .refused { background: var(--danger); color: var(--on-danger) }
    .now { position: absolute; inset-inline: 0; height: 2px; margin-top: -1px; background: var(--now); pointer-events: none; z-index: 1 }
    .now::before { content: ""; position: absolute; left: -5px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: inherit }
    @media (max-width: 899px) { .side { display: none } .head, .body { grid-template-columns: 56px repeat(var(--days), minmax(0, 1fr)) } .hours span { left: 4px } }`,
})
export class TimeGrid {
  readonly shop = input.required<Shop>();
  readonly days = input.required<LocalDate[]>();
  readonly appointments = input.required<Appointment[]>();
  readonly now = input.required<Now>();
  readonly picked = output<Appointment>();
  readonly opened = output<LocalDate>();
  readonly created = output<Slot>();
  readonly moved = output<Slot & { one: Appointment }>();

  /** Dropped where it doesn't fit. */
  readonly refused = output<void>();

  protected readonly range = computed(() => dayRange(this.days(), this.shop().hours, this.appointments()));
  protected readonly hours = computed(() => {
    const { from, to } = this.range();
    return Array.from({ length: (to - from) / 60 }, (_, i) => from + i * 60);
  });
  protected readonly ghost = signal<{ date: LocalDate; start: number } | null>(null);
  protected readonly dragging = signal<{ one: Appointment; date: LocalDate; start: number; fits: boolean } | null>(null);
  protected held: { one: Appointment; x: number; y: number; grip: number } | null = null;
  private dropped = false;
  private readonly scroll = viewChild.required<ElementRef<HTMLElement>>('scroll');

  protected readonly t = t;
  protected readonly price = price;
  protected readonly phoneText = phoneText;
  protected readonly clock = clock;
  protected readonly minutes = minutes;
  protected readonly startOf = startOf;
  protected readonly endOf = endOf;
  protected readonly longDate = longDate;
  protected readonly dayNumber = dayNumber;
  protected readonly shortTime = shortTime;
  protected readonly shortWeekday = shortWeekday;

  constructor() {
    // Opens on what matters: now, or the first appointment.
    afterNextRender(() => {
      const first = this.appointments().map(startOf).sort((a, b) => a - b)[0];
      const at = this.days().includes(this.now().date) ? minutes(this.now().time) : first;
      const area = this.scroll().nativeElement;
      if (at !== undefined) area.scrollTop = this.px(at) - area.clientHeight / 3;
    });
  }

  protected px(minute: number): number {
    return ((minute - this.range().from) / 15) * QUARTER;
  }

  protected on(day: LocalDate): Appointment[] {
    return this.appointments().filter((one) => dateOf(one) === day);
  }

  protected closed(day: LocalDate) {
    return closedIn(day, this.shop().hours, this.range());
  }

  protected tone(one: Appointment): number {
    return toneOf(one.service, this.shop().services);
  }

  protected describe(one: Appointment): string {
    const done = one.status === 'COMPLETED' ? [t().agenda.done] : [];
    return [`${shortTime(one.startsAt)} ${t().settings.to} ${shortTime(one.endsAt)}`, one.customerName, one.service, ...done].join(', ');
  }

  protected point(event: PointerEvent, day: LocalDate) {
    if (event.pointerType !== 'mouse' || this.dragging()) return;
    const column = event.currentTarget as HTMLElement;
    const start = this.quarterAt(event.clientY - column.getBoundingClientRect().top);
    const free = event.target === column && freeStarts(day, this.shop().hours, this.appointments(), 15, this.now()).includes(clock(start));
    this.ghost.set(free ? { date: day, start } : null);
  }

  protected create() {
    const at = this.ghost();
    if (at && !this.dropped) this.created.emit({ date: at.date, time: clock(at.start) });
    this.dropped = false;
  }

  protected pick(event: Event, one: Appointment) {
    event.stopPropagation();
    if (!this.dropped) this.picked.emit(one);
    this.dropped = false;
  }

  protected lift(event: PointerEvent, one: Appointment) {
    this.dropped = false;
    if (event.pointerType === 'touch' || event.button !== 0 || one.status !== 'BOOKED') return;
    const button = event.currentTarget as HTMLElement;
    this.held = { one, x: event.clientX, y: event.clientY, grip: event.clientY - button.getBoundingClientRect().top };
    button.setPointerCapture(event.pointerId);
  }

  protected drag(event: PointerEvent) {
    const held = this.held;
    // A small shake of the hand is still a click.
    if (!held || (!this.dragging() && Math.hypot(event.clientX - held.x, event.clientY - held.y) < 6)) return;
    const columns = [...this.scroll().nativeElement.querySelectorAll<HTMLElement>('.column')];
    const column = columns.find((one) => event.clientX < one.getBoundingClientRect().right) ?? columns.at(-1)!;
    const date = column.dataset['day']!;
    const length = endOf(held.one) - startOf(held.one);
    const start = Math.min(Math.max(this.quarterAt(event.clientY - held.grip - column.getBoundingClientRect().top + QUARTER / 2), this.range().from), this.range().to - length);
    const fits = freeStarts(date, this.shop().hours, this.appointments(), length, this.now(), held.one.id).includes(clock(start));
    this.ghost.set(null);
    this.dragging.set({ one: held.one, date, start, fits });
  }

  protected drop() {
    const move = this.dragging();
    this.held = null;
    this.dragging.set(null);
    if (!move) return;
    this.dropped = true;
    if (!move.fits) return this.refused.emit();
    const same = move.date === dateOf(move.one) && move.start === startOf(move.one);
    if (!same) this.moved.emit({ one: move.one, date: move.date, time: clock(move.start) });
  }

  /** Gives up the move. Letting go of the button afterwards is not a click. */
  protected abort() {
    this.dropped = !!this.dragging();
    this.held = null;
    this.dragging.set(null);
  }

  private quarterAt(y: number): number {
    return this.range().from + Math.floor(y / QUARTER) * 15;
  }
}
