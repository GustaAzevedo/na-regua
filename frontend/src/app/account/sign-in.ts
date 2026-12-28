import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Icon } from '../../ui/icon';
import { Brand } from '../shared/brand';
import { LanguagePicker, t } from '../shared/language';
import { problemText } from '../shared/problem';
import { SampleWeek } from '../shared/sample-week';
import { Session } from './session';

@Component({
  selector: 'nr-sign-in',
  imports: [Brand, FormsModule, Icon, LanguagePicker, RouterLink, SampleWeek],
  template: `
    <main>
      <header class="top"><nr-brand /><nr-language /></header>
      <div class="form">
        <h1>{{ creating() ? t().account.signUp : t().account.signIn }}</h1>
        <form (ngSubmit)="send()">
          @if (problem()) { <p id="problem" class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
          <label class="field">{{ t().account.email }} <input class="input" name="email" type="email" autocomplete="username" [(ngModel)]="email" required></label>
          <label class="field">{{ t().account.password }}
            <input class="input" name="password" type="password" [autocomplete]="creating() ? 'new-password' : 'current-password'" [(ngModel)]="password" required [attr.aria-describedby]="problem() ? 'problem' : null">
            @if (creating()) { <small>{{ t().account.rule }}</small> }</label>
          <input class="trap" name="website" [(ngModel)]="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="btn large" [attr.aria-disabled]="busy() || null">{{ creating() ? t().account.create : t().account.enter }}</button>
        </form>
        @if (creating()) { <p class="quiet">{{ t().account.has }} <a routerLink="/sign-in">{{ t().account.hasLink }}</a></p> }
        @else { <p class="quiet">{{ t().account.new }} <a routerLink="/sign-up">{{ t().account.newLink }}</a></p> }
      </div>
    </main>
    <aside>
      <div><h2 class="display">{{ t().account.pitch }}</h2><p>{{ t().account.about }}</p></div>
      <nr-sample-week />
    </aside>`,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); min-height: 100dvh }
    main { display: flex; flex-direction: column; padding: 8px 32px 32px }
    .form { display: grid; gap: 32px; width: min(100%, 400px); margin: auto }
    form { display: grid; gap: 20px }
    form .btn { margin-top: 4px }
    aside { display: grid; grid-template-rows: auto 1fr; gap: 48px; margin: 12px; padding: 48px 0 0 48px; border-radius: var(--radius-lg); background: #12263f; color: #fff; overflow: hidden }
    aside p { max-width: 40ch; margin-top: 16px; text-wrap: balance; color: #cfe3f7; font-size: var(--text-lg) }
    nr-sample-week { min-height: 320px; border-radius: var(--radius-lg) 0 0 }
    @media (max-width: 899px) { :host { grid-template-columns: 1fr } aside { display: none } main { padding: 8px 16px 32px } .form { margin-top: 48px } }`,
})
export class SignIn {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  readonly creating = input(false);
  protected readonly t = t;
  /** Hidden from people. Only a bot fills it in. */
  protected website = '';
  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly problem = signal('');

  protected async send() {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      const request = this.creating() ? this.session.register(this.email, this.password, this.website) : this.session.signIn(this.email, this.password);
      await firstValueFrom(request);
      await this.router.navigateByUrl(this.creating() ? '/settings' : '/agenda');
    } catch (error) {
      this.problem.set(problemText(error));
    } finally {
      this.busy.set(false);
    }
  }
}
