import { Component } from '@angular/core';

const COLORS = ['#7db8f5', '#5ed3bd', '#a994f7', '#f0b94a', '#f28ba5'];
/** Day, start and length in quarters of an hour, and color. */
const WEEK = ([
  [0, 1, 4, 0], [0, 7, 2, 2], [0, 12, 6, 1], [0, 21, 4, 4], [0, 28, 6, 0], [1, 3, 3, 3], [1, 8, 4, 0], [1, 16, 5, 4], [1, 24, 3, 2], [1, 30, 5, 1],
  [2, 0, 5, 1], [2, 9, 3, 0], [2, 14, 4, 2], [2, 21, 6, 0], [2, 31, 4, 3], [3, 4, 6, 4], [3, 12, 3, 3], [3, 18, 4, 0], [3, 25, 5, 1], [3, 33, 4, 2],
] as const).map(([day, start, length, color]) =>
  ({ left: `calc(56px + (100% - 56px) / 4 * ${day})`, top: `${start * 16 + 16}px`, height: `${length * 16 - 4}px`, background: COLORS[color] }));

/** A made-up week on the ruler, only to look at. */
@Component({
  selector: 'nr-sample-week',
  host: { 'aria-hidden': 'true', 'data-art': '' },
  template: `@for (block of week; track $index) { <i [style]="block"></i> }`,
  styles: `
    :host { position: relative; display: block; overflow: hidden; background:
      repeating-linear-gradient(#cfe3f7 0 1px, transparent 1px 64px) 0 0 / 24px 100% no-repeat, repeating-linear-gradient(#cfe3f7 0 1px, transparent 1px 16px) 0 0 / 12px 100% no-repeat,
      repeating-linear-gradient(rgb(255 255 255 / .1) 0 1px, transparent 1px 64px), #1c3048 }
    i { position: absolute; width: calc((100% - 56px) / 4 - 12px); border-radius: 12px }`,
})
export class SampleWeek {
  protected readonly week = WEEK;
}
