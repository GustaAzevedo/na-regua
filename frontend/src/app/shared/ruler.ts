import { Component, computed, input } from '@angular/core';

export interface Mark {
  /** Minutes since midnight. */
  start: number;
  end: number;
  kind: 'taken' | 'chosen';
}

/** A stretch of the day drawn as a ruler. It only illustrates: the text next to it says the same. */
@Component({
  selector: 'nr-ruler',
  host: { 'aria-hidden': 'true' },
  template: `
    @for (mark of marks(); track mark.kind + $index) { <i [class]="mark.kind" [style.left.%]="at(mark.start)" [style.width.%]="at(mark.end) - at(mark.start)"></i> }
    @for (tick of ticks(); track tick) { <b [class.half]="tick % 60 === 30" [class.quarter]="tick % 30 === 15" [style.left.%]="at(tick)"></b> }
    @for (hour of hours(); track hour) { <span class="num" [style.left.%]="at(hour)">{{ hour / 60 }}</span> }`,
  styles: `
    :host { position: relative; display: block; height: 72px; overflow: hidden; border-radius: var(--radius-sm); background: var(--sunken) }
    b { position: absolute; top: 0; width: 1px; height: 20px; background: var(--quiet) }
    .half { height: 12px }
    .quarter { height: 8px }
    span { position: absolute; top: 20px; padding-left: 4px; color: var(--quiet); font-size: var(--text-xs); font-weight: 600; line-height: 16px }
    i { position: absolute; bottom: 0; height: 32px }
    .taken { background: repeating-linear-gradient(-45deg, var(--line-strong) 0 2px, transparent 2px 6px); opacity: .7 }
    .chosen { border-radius: 4px; background: var(--accent); transition: left var(--base) var(--ease), width var(--base) var(--ease) }`,
})
export class Ruler {
  /** Minutes since midnight. */
  readonly from = input.required<number>();
  readonly to = input.required<number>();
  readonly marks = input<Mark[]>([]);

  protected readonly ticks = computed(() =>
    Array.from({ length: Math.max(0, Math.ceil((this.to() - this.from()) / 15) - 1) }, (_, i) => this.from() + (i + 1) * 15));
  protected readonly hours = computed(() => [this.from(), ...this.ticks()].filter((minute) => minute % 60 === 0));

  protected at(minute: number): number {
    return ((Math.min(Math.max(minute, this.from()), this.to()) - this.from()) / (this.to() - this.from())) * 100;
  }
}
