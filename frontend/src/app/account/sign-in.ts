import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { problemText } from '../shared/problem';
import { Session } from './session';

@Component({
  selector: 'nr-sign-in',
  imports: [FormsModule, RouterLink],
  template: `
    <main class="phone">
      <a class="link" routerLink="/">Voltar</a>
      <h1>{{ creating() ? 'Abra sua agenda' : 'Entre na sua agenda' }}</h1>
      <form class="fields" (ngSubmit)="send()">
        <label>E-mail <input name="email" type="email" autocomplete="username" [(ngModel)]="email" required></label>
        <label>Senha <input name="password" type="password" [autocomplete]="creating() ? 'new-password' : 'current-password'" [(ngModel)]="password" required [attr.aria-describedby]="problem() ? 'erro' : creating() ? 'regra' : null"></label>
        @if (creating()) { <p id="regra">Use 10 caracteres ou mais.</p> }
        @if (problem()) { <p id="erro" class="problem" role="alert">{{ problem() }}</p> }
        <button class="btn" [disabled]="busy()">{{ creating() ? 'Criar conta' : 'Entrar' }}</button>
      </form>
      @if (creating()) { <p>Já tem conta? <a routerLink="/entrar">Entre</a></p> }
      @else { <p>Tem uma barbearia? <a routerLink="/criar-conta">Crie sua conta</a></p> }
    </main>`,
})
export class SignIn {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  readonly creating = input(false);
  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly problem = signal('');

  protected async send() {
    if (this.busy()) return;
    this.busy.set(true);
    this.problem.set('');
    try {
      const request = this.creating() ? this.session.register(this.email, this.password) : this.session.signIn(this.email, this.password);
      await firstValueFrom(request);
      await this.router.navigateByUrl(this.creating() ? '/ajustes' : '/agenda');
    } catch (error) {
      this.problem.set(problemText(error));
    } finally {
      this.busy.set(false);
    }
  }
}
