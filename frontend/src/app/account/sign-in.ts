import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LanguagePicker, t } from '../shared/language';
import { problemText } from '../shared/problem';
import { Session } from './session';

@Component({
  selector: 'nr-sign-in',
  imports: [FormsModule, LanguagePicker, RouterLink],
  template: `
    <main class="phone">
      <div class="top"><a class="link" routerLink="/">{{ t().back }}</a><nr-language /></div>
      <h1>{{ creating() ? t().account.signUp : t().account.signIn }}</h1>
      <form class="fields" (ngSubmit)="send()">
        <label>{{ t().account.email }} <input name="email" type="email" autocomplete="username" [(ngModel)]="email" required></label>
        <label>{{ t().account.password }} <input name="password" type="password" [autocomplete]="creating() ? 'new-password' : 'current-password'" [(ngModel)]="password" required [attr.aria-describedby]="problem() ? 'problem' : creating() ? 'rule' : null"></label>
        @if (creating()) { <p id="rule">{{ t().account.rule }}</p> }
        <input class="trap" name="website" [(ngModel)]="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        @if (problem()) { <p id="problem" class="problem" role="alert">{{ problem() }}</p> }
        <button class="btn" [disabled]="busy()">{{ creating() ? t().account.create : t().account.enter }}</button>
      </form>
      @if (creating()) { <p>{{ t().account.has }} <a routerLink="/sign-in">{{ t().account.hasLink }}</a></p> }
      @else { <p>{{ t().account.new }} <a routerLink="/sign-up">{{ t().account.newLink }}</a></p> }
    </main>`,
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
