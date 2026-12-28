import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, EMPTY, startWith, Subject, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Icon } from '../../ui/icon';
import { initials } from '../agenda/day';
import { Brand } from '../shared/brand';
import { LanguagePicker, t } from '../shared/language';
import { problemText } from '../shared/problem';
import { SampleWeek } from '../shared/sample-week';
import { Profile } from '../shop/shop';
import { Shops } from '../shop/shops';

@Component({
  selector: 'nr-shop-list',
  imports: [Brand, FormsModule, Icon, LanguagePicker, RouterLink, SampleWeek],
  template: `
    <div class="center">
      <header class="top"><nr-brand /><div class="tools"><nr-language /><a class="btn soft" routerLink="/sign-in"><ui-icon name="calendar" /><span>{{ t().shops.enter }}</span></a></div></header>
      <main>
        <div class="hero"><div><h1 class="display">{{ t().shops.title }}</h1>
        <label class="with-icon"><span class="sr">{{ t().shops.search }}</span><ui-icon name="search" />
          <input class="input" type="search" name="search" [placeholder]="t().shops.search" [(ngModel)]="text" (ngModelChange)="typed.next()"></label></div><nr-sample-week /></div>
        @if (problem()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ problem() }}</p> }
        @if (shops(); as found) {
          <ul>
            @for (shop of found; track shop.slug) {
              <li><a class="card" [routerLink]="['/b', shop.slug]"><span class="avatar" aria-hidden="true">{{ initials(shop.name) }}</span>
                <span><strong>{{ shop.name }}</strong><br><span class="quiet small">{{ shop.city }}</span></span><ui-icon name="chevronRight" /></a></li>
            }
          </ul>
          @if (!found.length) { <div class="empty card"><ui-icon name="search" /><p>{{ text ? t().shops.none : t().shops.empty }}</p></div> }
        } @else if (!problem()) { <ul>@for (i of [1, 2, 3]; track i) { <li class="bone"></li> }</ul> }
      </main>
      <aside>
        <div><h2>{{ t().shops.owner }}</h2><p>{{ t().shops.ownerAbout }}</p><a class="btn soft" routerLink="/sign-up">{{ t().account.create }}</a></div>
        <span class="pole" aria-hidden="true"></span>
      </aside>
    </div>`,
  styles: `
    .center { display: flex; flex-direction: column; min-height: 100dvh }
    .tools { display: flex; align-items: center; gap: 8px }
    main { display: grid; gap: 24px; padding: 16px 0 24px }
    .hero { display: grid; grid-template-columns: 1.1fr 1fr; min-height: 384px; border-radius: var(--radius-lg); background: #12263f; color: #fff; overflow: hidden }
    .hero > div { display: grid; align-content: center; gap: 32px; padding: 48px }
    .hero label { color: var(--text) }
    nr-sample-week { margin: 32px 0 0; border-radius: var(--radius-lg) 0 0 }
    .input { min-height: 56px; border-radius: 16px; font-size: var(--text-lg); box-shadow: var(--shadow-1) }
    .with-icon > ui-icon { top: 18px }
    ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 16px }
    li a { display: flex; align-items: center; gap: 16px; padding: 20px; text-decoration: none; transition: box-shadow var(--fast), translate var(--fast) }
    li a:hover { box-shadow: var(--shadow-2); translate: 0 -2px }
    li a > ui-icon { margin-left: auto; color: var(--quiet) }
    li .avatar { width: 48px; height: 48px; border-radius: 12px }
    li.bone { height: 88px; border-radius: var(--radius-lg) }
    aside { display: flex; justify-content: space-between; margin-bottom: 32px; border-radius: var(--radius-lg); background: var(--accent-soft); color: var(--on-accent-soft); overflow: hidden }
    aside div { display: grid; grid-template-columns: 1fr auto; align-items: center; flex: 1; gap: 8px 24px; padding: 32px }
    aside p { max-width: 48ch }
    aside .btn { grid-area: 1 / 2 / 3 }
    .pole { flex: none; width: 120px }
    @media (max-width: 899px) { aside div { grid-template-columns: 1fr; justify-items: start } aside .btn { grid-area: auto; margin-top: 16px } .hero { grid-template-columns: 1fr; min-height: 0 } .hero > div { gap: 24px; padding: 32px 24px } nr-sample-week { height: 120px; margin: 0 0 0 24px } }
    @media (max-width: 560px) { main { padding: 8px 0 16px } .tools .btn { width: 44px; padding: 0 } .tools .btn span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%) } aside div { padding: 24px } .pole { width: 32px } }`,
})
export class ShopList {
  private readonly api = inject(Shops);
  protected readonly t = t;
  protected readonly initials = initials;
  protected text = '';
  protected readonly typed = new Subject<void>();
  protected readonly shops = signal<Profile[] | null>(null);
  protected readonly problem = signal('');

  constructor() {
    this.typed.pipe(
      debounceTime(250), startWith(undefined),
      switchMap(() => this.api.search(this.text).pipe(catchError((error) => {
        this.problem.set(problemText(error));
        return EMPTY;
      }))),
      takeUntilDestroyed(),
    ).subscribe((shops) => {
      this.problem.set('');
      this.shops.set(shops);
    });
  }
}
