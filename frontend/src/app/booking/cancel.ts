import { afterNextRender, Component, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Icon } from '../../ui/icon';
import { Brand } from '../shared/brand';
import { LanguagePicker, t } from '../shared/language';
import { problemText } from '../shared/problem';
import { Appointments } from './appointments';

@Component({
  selector: 'nr-cancel',
  imports: [Brand, Icon, LanguagePicker, RouterLink],
  template: `
    <header class="top center"><nr-brand /><nr-language /></header>
    <main class="solo card">
      @if (done()) {
        <h1 #title tabindex="-1">{{ t().cancel.done }}</h1>
        <p class="quiet">{{ t().cancel.free }}</p>
        <a class="btn large" routerLink="/">{{ t().cancel.again }}</a>
      } @else {
        <h1>{{ t().cancel.title }}</h1>
        <p class="quiet">{{ t().cancel.about }}</p>
        @if (problem()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
        <button type="button" class="btn danger large" [attr.aria-disabled]="busy() || null" (click)="cancel()">{{ t().cancel.yes }}</button>
      }
    </main>`,
})
export class Cancel {
  private readonly appointments = inject(Appointments);
  /** The code comes after the #, a part of the address that browsers never send to a server. */
  private readonly code = inject(ActivatedRoute).snapshot.fragment ?? '';
  private readonly injector = inject(Injector);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
  protected readonly t = t;
  readonly id = input.required<string>();
  protected readonly busy = signal(false);
  protected readonly done = signal(false);
  protected readonly problem = signal('');

  protected async cancel() {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      await firstValueFrom(this.appointments.cancel(this.id(), this.code));
      this.done.set(true);
      // The button that had the focus is gone.
      afterNextRender(() => this.title()?.nativeElement.focus(), { injector: this.injector });
    } catch (error) {
      this.problem.set(problemText(error));
    } finally {
      this.busy.set(false);
    }
  }
}
