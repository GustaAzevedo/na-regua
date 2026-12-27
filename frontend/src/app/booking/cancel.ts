import { afterNextRender, Component, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemText } from '../shared/problem';
import { Appointments } from './appointments';

@Component({
  selector: 'nr-cancel',
  imports: [RouterLink],
  template: `
    <main class="phone">
      @if (done()) {
        <h1 #title tabindex="-1">Horário cancelado.</h1>
        <p class="lead">Ele já está livre para outra pessoa.</p>
        <a class="btn" routerLink="/">Marcar outro horário</a>
      } @else {
        <h1>Cancelar seu horário?</h1>
        <p class="lead">Depois disso, outra pessoa pode marcar no seu lugar.</p>
        @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
        <button type="button" class="btn" [disabled]="busy()" (click)="cancel()">Sim, cancelar</button>
      }
    </main>`,
})
export class Cancel {
  private readonly appointments = inject(Appointments);
  /** The code comes after the #, a part of the address that browsers never send to a server. */
  private readonly code = inject(ActivatedRoute).snapshot.fragment ?? '';
  private readonly injector = inject(Injector);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');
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
