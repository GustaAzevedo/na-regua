import { Component, computed, input, output } from '@angular/core';
import { t } from '../shared/language';
import { dayNumber, LocalDate, longDate, monthWeeks, shortTime, shortWeekday, weekday } from '../shared/time';
import { Shop } from '../shop/shop';
import { Appointment, dateOf, Now, toneOf } from './day';

const SHOWN = 3;

/** The month with a glimpse of each day. A click opens the day. */
@Component({
  selector: 'nr-month-grid',
  template: `
    <div class="names" aria-hidden="true">@for (day of weeks()[0]; track day) { <span>{{ shortWeekday(day) }}</span> }</div>
    <ul [style.--weeks]="weeks().length">
      @for (day of days(); track day) {
        <li>
          <button type="button" [class.outside]="day.slice(0, 7) !== date().slice(0, 7)" [class.shut]="!open(day)" [attr.aria-current]="day === now().date ? 'date' : null"
                  [attr.aria-label]="longDate(day) + ', ' + t().agenda.count(on(day).length)" (click)="opened.emit(day)">
            <b class="num">{{ dayNumber(day) }}</b>
            @for (one of on(day).slice(0, shown); track one.id) {
              <span class="one" [class.done]="one.status === 'COMPLETED'" [style.--tone]="'var(--tone-' + tone(one) + ')'" [style.--ink]="'var(--tone-' + tone(one) + '-ink)'" [style.--bar]="'var(--tone-' + tone(one) + '-bar)'"><span class="num">{{ shortTime(one.startsAt) }}</span> {{ one.customerName }}</span>
            }
            @if (on(day).length > shown) { <span class="more">{{ t().agenda.more(on(day).length - shown) }}</span> }
          </button>
        </li>
      }
    </ul>`,
  styles: `
    :host { display: grid; grid-template-rows: auto 1fr; min-height: 0; overflow: auto }
    .names, ul { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)) }
    .names { border-bottom: 1px solid var(--line) }
    .names span { padding: 12px; color: var(--quiet); font-size: var(--text-xs); font-weight: 600; line-height: 1.33; text-transform: capitalize }
    ul { grid-template-rows: repeat(var(--weeks), minmax(120px, 1fr)) }
    li { border-bottom: 1px solid var(--line) }
    li:not(:nth-child(7n + 1)) { border-left: 1px solid var(--line) }
    li button { display: grid; align-content: start; gap: 4px; width: 100%; height: 100%; padding: 8px; border: 0; background: none; text-align: left; font-size: var(--text-xs); line-height: 16px; transition: background-color var(--fast) }
    li button:hover { background: var(--sunken) }
    b { display: grid; place-content: center; width: 28px; height: 28px; border-radius: 50%; font-size: var(--text-sm); font-weight: 600 }
    [aria-current] b { background: var(--accent); color: var(--on-accent) }
    .outside b { color: var(--quiet); font-weight: 400 }
    .shut { background: color-mix(in srgb, var(--sunken) 50%, transparent) }
    .one { padding: 4px 8px; border-radius: 4px; background: var(--tone); color: var(--ink); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
    .one .num { font-weight: 500 }
    .more { padding-left: 8px; color: var(--quiet); font-weight: 600 }
    @media (min-width: 900px) { .done { background: none; box-shadow: inset 0 0 0 1px var(--line); color: var(--quiet) } }
    @media (max-width: 899px) {
      ul { grid-template-rows: repeat(var(--weeks), minmax(72px, 1fr)) }
      .names span { padding: 8px 0; text-align: center }
      li button { justify-items: center; grid-template-columns: repeat(3, 8px); justify-content: center; padding: 4px 0 }
      b, .more { grid-column: 1 / -1 }
      .more { padding: 0; font-size: 0 }
      .one { width: 8px; height: 8px; padding: 0; border-radius: 50%; background: var(--bar); font-size: 0 }
      .done { background: none; box-shadow: inset 0 0 0 2px var(--bar) }
    }`,
})
export class MonthGrid {
  readonly shop = input.required<Shop>();
  readonly date = input.required<LocalDate>();
  readonly appointments = input.required<Appointment[]>();
  readonly now = input.required<Now>();
  readonly opened = output<LocalDate>();

  protected readonly weeks = computed(() => monthWeeks(this.date()));
  protected readonly days = computed(() => this.weeks().flat());
  protected readonly shown = SHOWN;
  protected readonly t = t;
  protected readonly longDate = longDate;
  protected readonly dayNumber = dayNumber;
  protected readonly shortTime = shortTime;
  protected readonly shortWeekday = shortWeekday;

  protected on(day: LocalDate): Appointment[] {
    return this.appointments().filter((one) => dateOf(one) === day);
  }

  protected open(day: LocalDate): boolean {
    return this.shop().hours.some((period) => period.day === weekday(day));
  }

  protected tone(one: Appointment): number {
    return toneOf(one.service, this.shop().services);
  }
}
