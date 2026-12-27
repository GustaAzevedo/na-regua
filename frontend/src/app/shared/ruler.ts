import { Component, computed, input } from '@angular/core';

export interface Mark {
  /** Minutes since midnight. */
  start: number;
  end: number;
  kind: 'taken' | 'chosen';
}

/** A stretch of the day drawn as a ruler, with one tick every 15 minutes. It only illustrates: the text next to it says the same. */
@Component({
  selector: 'nr-ruler',
  template: `
    <svg [attr.viewBox]="view()" [attr.width]="vertical() ? 96 : null" [attr.height]="vertical() ? length() : null"
         [attr.preserveAspectRatio]="'xMinYMin'" aria-hidden="true">
      @for (mark of marks(); track $index) {
        @if (clip(mark); as part) {
          <rect [class]="mark.kind"
                [attr.x]="vertical() ? 76 : part.at" [attr.y]="vertical() ? part.at : 60"
                [attr.width]="vertical() ? 20 : part.size" [attr.height]="vertical() ? part.size : 36" />
        }
      }
      @for (tick of ticks(); track tick.at) {
        <rect class="tick" [attr.x]="vertical() ? 0 : tick.at" [attr.y]="vertical() ? tick.at : 0"
              [attr.width]="vertical() ? tick.size : 1.5" [attr.height]="vertical() ? 1.5 : tick.size" />
        @if (tick.hour !== null) {
          <text [attr.x]="vertical() ? 36 : tick.at + 5" [attr.y]="vertical() ? tick.at + 18 : 48">{{ tick.hour }}</text>
        }
      }
    </svg>`,
  styles: `
    :host { display: block; background: var(--naregua-ruler); border-radius: 4px; overflow: hidden }
    svg { display: block; max-width: 100% }
    .tick, text { fill: var(--naregua-ink) }
    text { font: 400 16px "Host Grotesk", system-ui, sans-serif }
    .taken { fill: var(--naregua-taken) }
    .chosen { fill: var(--naregua-chosen); transition: x .2s ease-out, y .2s ease-out }`,
})
export class Ruler {
  /** Minutes since midnight. */
  readonly from = input.required<number>();
  readonly to = input.required<number>();
  readonly marks = input<Mark[]>([]);
  readonly vertical = input(false);
  /** Pixels per 15 minutes on the vertical ruler. The horizontal one always fits its container. */
  readonly step = input(20);

  private readonly steps = computed(() => Math.max(1, (this.to() - this.from()) / 15));
  private readonly unit = computed(() => (this.vertical() ? this.step() : 342 / this.steps()));
  protected readonly length = computed(() => this.steps() * this.unit());
  protected readonly view = computed(() => (this.vertical() ? `0 0 96 ${this.length()}` : '0 0 342 96'));
  protected readonly ticks = computed(() =>
    Array.from({ length: Math.ceil(this.steps()) }, (_, i) => {
      const minute = (this.from() + i * 15) % 60;
      return {
        at: i * this.unit(),
        size: minute === 0 ? 30 : minute === 30 ? 20 : 12,
        hour: minute === 0 ? (this.from() + i * 15) / 60 : null,
      };
      // On a long day the quarters would run together, so only half hours are drawn.
    }).filter((tick) => this.vertical() || this.unit() >= 12 || tick.size > 12));

  protected clip(mark: Mark) {
    const start = Math.max(mark.start, this.from());
    const end = Math.min(mark.end, this.to());
    return end > start ? { at: ((start - this.from()) / 15) * this.unit(), size: ((end - start) / 15) * this.unit() } : null;
  }
}
