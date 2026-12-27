import { Component, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Session } from './session';

@Component({
  selector: 'nr-owner-header',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header>
      <strong>{{ shop() || 'Na Régua' }}</strong>
      <nav aria-label="Principal">
        <a routerLink="/agenda" routerLinkActive="on" ariaCurrentWhenActive="page">Agenda</a>
        <a routerLink="/ajustes" routerLinkActive="on" ariaCurrentWhenActive="page">Serviços e horários</a>
        <button type="button" (click)="leave()">Sair</button>
      </nav>
    </header>`,
  styles: `
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0 32px; padding: 12px var(--edge); font-weight: 500 }
    nav { display: flex; gap: 28px }
    a, button { display: inline-flex; align-items: center; min-height: 48px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: none; cursor: pointer }
    a:hover, button:hover, .on { text-decoration: underline; text-underline-offset: 5px }`,
})
export class OwnerHeader {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  readonly shop = input<string>();

  protected leave() {
    const home = () => void this.router.navigateByUrl('/entrar');
    this.session.signOut().subscribe({ next: home, error: home });
  }
}
