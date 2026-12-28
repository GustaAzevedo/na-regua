import { Component, computed, input, model } from '@angular/core';
import { t } from '../shared/language';
import { LocalTime } from '../shared/time';
import { byPartOfDay } from './calendar';

/** Free times as blocks to tap, split into morning, afternoon and evening. */
@Component({
  selector: 'nr-time-choice',
  template: `
    @for (part of parts(); track part.name) {
      <div role="group" [attr.aria-label]="t().book.parts[part.name]">
        <h3 class="quiet">{{ t().book.parts[part.name] }}</h3>
        <div class="times">
          @for (option of part.times; track option) {
            <button type="button" class="choice num" [attr.aria-pressed]="option === value()" (click)="value.set(option)">{{ option }}</button>
          }
        </div>
      </div>
    }`,
  styles: `
    :host { display: grid; gap: 20px }
    h3 { margin-bottom: 8px }
    .times { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 8px }
    button { min-height: 44px; padding: 0; text-align: center; font-size: var(--text-sm); font-weight: 600 }`,
})
export class TimeChoice {
  readonly times = input.required<LocalTime[]>();
  readonly value = model.required<LocalTime>();
  protected readonly parts = computed(() => byPartOfDay(this.times()));
  protected readonly t = t;
}
