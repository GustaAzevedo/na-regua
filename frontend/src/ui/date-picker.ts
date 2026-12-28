import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, linkedSignal, model, signal } from '@angular/core';
import { t } from '../app/shared/language';
import { Icon } from './icon';
import { addDays, addMonths, datesFrom, dayNumber, LocalDate, longDate, monthTitle, monthWeeks, startOfWeek, weekdayName } from '../app/shared/time';

/**
 * A month to choose a day from. Compact, it shows one week and opens to the month.
 * The keys follow the date grid of the WAI-ARIA practices: arrows, Home, End and Page Up or Down.
 */
@Component({
  selector: 'ui-date-picker',
  imports: [Icon],
  template: `
    <div class="bar">
      @if (compact()) {
        <button type="button" class="month" [attr.aria-expanded]="open()" (click)="open.set(!open())">{{ title() }}
          <ui-icon name="chevronDown" [class.up]="open()" /></button>
      } @else { <strong class="month">{{ title() }}</strong> }
      <button type="button" class="icon-btn" [attr.aria-label]="open() ? t().calendar.previousMonth : t().calendar.previousWeek" [attr.aria-disabled]="!canMove(-1) || null" (click)="move(-1)"><ui-icon name="chevronLeft" /></button>
      <button type="button" class="icon-btn" [attr.aria-label]="open() ? t().calendar.nextMonth : t().calendar.nextWeek" [attr.aria-disabled]="!canMove(1) || null" (click)="move(1)"><ui-icon name="chevronRight" /></button>
    </div>
    <p class="sr" aria-live="polite">{{ title() }}</p>
    <table role="grid" [attr.aria-label]="label() || title()" (keydown)="press($event)">
      <thead><tr>
        @for (day of weeks()[0]; track day) { <th scope="col"><span aria-hidden="true">{{ weekdayName(day, 'narrow') }}</span><span class="sr">{{ weekdayName(day, 'long') }}</span></th> }
      </tr></thead>
      <tbody>
        @for (week of weeks(); track week[0]) {
          <tr>
            @for (day of week; track day) {
              <td role="gridcell" [attr.aria-selected]="day === value()">
                <button type="button" [attr.data-day]="day" [tabIndex]="day === cursor() ? 0 : -1" [attr.aria-disabled]="!allowed(day) || null"
                        [attr.aria-current]="day === today() ? 'date' : null" [attr.aria-label]="describe(day)"
                        [class.outside]="open() && day.slice(0, 7) !== cursor().slice(0, 7)" (click)="choose(day)">
                  {{ dayNumber(day) }}@if (busy().has(day)) { <i></i> }</button>
              </td>
            }
          </tr>
        }
      </tbody>
    </table>`,
  styles: `
    :host { display: block }
    .bar { display: flex; align-items: center; margin-bottom: 4px }
    .month { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; margin-right: auto; padding: 0; border: 0; background: none; color: inherit; font-weight: 600 }
    .month ui-icon { transition: rotate var(--base) var(--ease) }
    .up { rotate: 180deg }
    table { width: 100%; border-collapse: collapse; table-layout: fixed }
    th { height: 32px; padding: 0; color: var(--quiet); font-size: var(--text-xs); font-weight: 600 }
    td { height: 40px; padding: 0; text-align: center }
    td button { position: relative; width: min(100%, 44px); aspect-ratio: 1; padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; font-size: var(--text-sm); font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; transition: background-color var(--fast) }
    td button:hover { background: var(--sunken) }
    .outside { color: var(--quiet) }
    [aria-current] { font-weight: 700; box-shadow: inset 0 0 0 2px var(--accent) }
    td [aria-disabled] { color: var(--quiet); font-weight: 400; opacity: .6; cursor: default }
    td [aria-disabled]:hover { background: none }
    [aria-selected=true] button { background: var(--accent); color: var(--on-accent); font-weight: 700; box-shadow: none }
    i { position: absolute; left: calc(50% - 2px); bottom: 6px; width: 4px; height: 4px; border-radius: 50%; background: currentColor }`,
})
export class DatePicker {
  readonly value = model.required<LocalDate>();
  readonly today = input.required<LocalDate>();
  readonly label = input('');
  readonly min = input<LocalDate>();
  readonly max = input<LocalDate>();
  /** Which days can be chosen inside the limits. */
  readonly enabled = input<(day: LocalDate) => boolean>(() => true);
  /** Days that get a dot, because something is booked. */
  readonly busy = input<ReadonlySet<LocalDate>>(new Set());
  readonly compact = input(false);

  protected readonly open = linkedSignal(() => !this.compact());
  /** The day the keyboard is on. It can walk away from the chosen one. */
  protected readonly cursor = linkedSignal(() => this.value());
  protected readonly title = computed(() => monthTitle(this.cursor()));
  protected readonly weeks = computed(() => {
    if (this.open()) return monthWeeks(this.cursor());
    return [datesFrom(startOfWeek(this.cursor()), 7)];
  });

  private readonly page = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  protected readonly t = t;
  protected readonly dayNumber = dayNumber;
  protected readonly weekdayName = weekdayName;

  protected allowed(day: LocalDate): boolean {
    return this.inside(day) && this.enabled()(day);
  }

  protected describe(day: LocalDate): string {
    const notes = [this.allowed(day) ? '' : t().calendar.closed, this.busy().has(day) ? t().calendar.booked : ''].filter(Boolean);
    return [longDate(day), ...notes].join(', ');
  }

  protected choose(day: LocalDate) {
    if (!this.allowed(day)) return;
    this.value.set(day);
    this.cursor.set(day);
  }

  protected canMove(way: 1 | -1): boolean {
    const edge = way < 0 ? this.min() : this.max();
    if (!edge) return true;
    const size = this.open() ? 7 : 10;
    const here = this.open() ? this.cursor() : startOfWeek(this.cursor());
    const there = this.open() ? edge : startOfWeek(edge);
    return way < 0 ? here.slice(0, size) > there.slice(0, size) : here.slice(0, size) < there.slice(0, size);
  }

  protected move(way: 1 | -1) {
    if (!this.canMove(way)) return;
    this.cursor.set(this.clamp(this.open() ? addMonths(this.cursor(), way) : addDays(this.cursor(), way * 7)));
  }

  protected press(event: KeyboardEvent) {
    const day = this.cursor();
    const next = {
      ArrowLeft: () => addDays(day, -1), ArrowRight: () => addDays(day, 1), ArrowUp: () => addDays(day, -7), ArrowDown: () => addDays(day, 7),
      Home: () => startOfWeek(day), End: () => addDays(startOfWeek(day), 6),
      PageUp: () => addMonths(day, event.shiftKey ? -12 : -1), PageDown: () => addMonths(day, event.shiftKey ? 12 : 1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    this.cursor.set(this.clamp(next()));
    afterNextRender(() => this.page.querySelector<HTMLElement>(`[data-day="${this.cursor()}"]`)?.focus(), { injector: this.injector });
  }

  private inside(day: LocalDate): boolean {
    return this.clamp(day) === day;
  }

  /** ISO dates sort as text. */
  private clamp(day: LocalDate): LocalDate {
    const min = this.min();
    const max = this.max();
    return min && day < min ? min : max && day > max ? max : day;
  }
}
