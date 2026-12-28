import { Component, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../../ui/icon';
import { Brand } from '../shared/brand';
import { LanguagePicker, t } from '../shared/language';
import { Profile } from '../shop/shop';
import { Session } from './session';

/** The frame of the owner's screens: a side bar on a computer, a tab bar on a phone. */
@Component({
  selector: 'nr-owner-shell',
  imports: [Brand, Icon, LanguagePicker, RouterLink, RouterLinkActive],
  template: `
    <aside>
      <nr-brand />
      <nav [attr.aria-label]="t().menu.label">
        <a routerLink="/agenda" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: false }" ariaCurrentWhenActive="page"><ui-icon name="calendar" />{{ t().menu.agenda }}</a>
        <a routerLink="/settings" routerLinkActive="on" ariaCurrentWhenActive="page"><ui-icon name="store" />{{ t().menu.settings }}</a>
      </nav>
      <div class="extra"><ng-content select="[side]" /></div>
      <div class="foot">
        @if (shop(); as current) {
          <a class="shop" [routerLink]="['/b', current.slug]"><span class="avatar" aria-hidden="true"><ui-icon name="scissors" /></span><span><strong>{{ current.name }}</strong><br><span class="quiet">{{ t().menu.page }}</span></span></a>
        }
        <div class="tools"><nr-language /><button type="button" class="icon-btn" [attr.aria-label]="t().menu.leave" [title]="t().menu.leave" (click)="leave()"><ui-icon name="leave" /></button></div>
      </div>
    </aside>
    <main><ng-content /></main>`,
  styles: `
    :host { display: grid; grid-template-columns: 296px minmax(0, 1fr); height: 100dvh }
    aside { display: flex; flex-direction: column; gap: 16px; padding: 20px 16px 16px 24px; overflow-y: auto; scrollbar-width: none }
    nr-brand { padding: 0 8px }
    nav { display: grid; gap: 4px }
    nav a { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 12px; border-radius: var(--radius); color: var(--quiet); font-size: var(--text-sm); font-weight: 600; text-decoration: none; transition: background-color var(--fast), color var(--fast) }
    nav a:hover { background: var(--sunken) }
    nav a.on { background: var(--accent-soft); color: var(--on-accent-soft) }
    .extra { display: grid; align-content: start; padding-top: 16px; border-top: 1px solid var(--line) }
    .extra:empty { display: none }
    .foot { margin-top: auto; padding-top: 16px }
    .shop { display: flex; align-items: center; gap: 12px; padding: 8px; border-radius: var(--radius); font-size: var(--text-sm); line-height: 20px; text-decoration: none }
    .shop:hover { background: var(--sunken) }
    .shop strong { white-space: nowrap }
    .tools { display: flex; justify-content: space-between; align-items: center; margin-top: 4px }
    main { display: flex; flex-direction: column; min-height: 0; padding: 0 24px 24px 8px; overflow-y: auto }
    @media (max-width: 899px) {
      :host { display: block; height: auto; min-height: 100dvh }
      main { height: calc(100dvh - 64px); padding: 0 16px 16px }
      aside { display: contents }
      nr-brand, .extra, .shop { display: none }
      nav { position: fixed; inset: auto 0 0; z-index: 4; grid-template-columns: 1fr 1fr; height: 64px; padding: 4px 16px; background: var(--surface); border-top: 1px solid var(--line) }
      nav a { flex-direction: column; justify-content: center; gap: 4px; font-size: var(--text-xs); line-height: 16px }
      nav a.on { background: none; color: var(--text) }
      nav a.on ui-icon { background: var(--accent-soft); border-radius: var(--radius-full); padding: 0 16px; box-sizing: content-box }
      .foot { position: absolute; top: 12px; right: 16px; padding: 0; display: none }
      :host(.with-tools) .foot { display: block }
      .tools { margin: 0 }
    }`,
})
export class OwnerShell {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly t = t;
  readonly shop = input<Profile>();

  protected leave() {
    const home = () => void this.router.navigateByUrl('/sign-in');
    this.session.signOut().subscribe({ next: home, error: home });
  }
}
