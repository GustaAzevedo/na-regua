import { Component, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { LanguagePicker, t } from '../shared/language';
import { Session } from './session';

@Component({
  selector: 'nr-owner-header',
  imports: [LanguagePicker, RouterLink, RouterLinkActive],
  template: `
    <header>
      <strong>{{ shop() || 'Na Régua' }}</strong>
      <nr-language />
      <nav [attr.aria-label]="t().menu.label">
        <a routerLink="/agenda" routerLinkActive="on" ariaCurrentWhenActive="page">{{ t().menu.agenda }}</a>
        <a routerLink="/settings" routerLinkActive="on" ariaCurrentWhenActive="page">{{ t().menu.settings }}</a>
        <button type="button" (click)="leave()">{{ t().menu.leave }}</button>
      </nav>
    </header>`,
  styles: `
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0 32px; padding: 12px var(--edge); font-weight: 500 }
    nav { display: flex; flex-wrap: wrap; gap: 0 28px }
    nr-language { order: 1 }
    strong { margin-right: auto }
    a, button { display: inline-flex; align-items: center; min-height: 48px; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-decoration: none; cursor: pointer }
    a:hover, button:hover, .on { text-decoration: underline; text-underline-offset: 5px }
    @media (max-width: 760px) { nr-language { order: 0 } nav { flex-basis: 100% } }`,
})
export class OwnerHeader {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly t = t;
  readonly shop = input<string>();

  protected leave() {
    const home = () => void this.router.navigateByUrl('/sign-in');
    this.session.signOut().subscribe({ next: home, error: home });
  }
}
