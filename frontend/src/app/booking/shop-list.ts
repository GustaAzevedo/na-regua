import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, EMPTY, startWith, Subject, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LanguagePicker, t } from '../shared/language';
import { problemText } from '../shared/problem';
import { Profile } from '../shop/shop';
import { Shops } from '../shop/shops';

@Component({
  selector: 'nr-shop-list',
  imports: [FormsModule, LanguagePicker, RouterLink],
  template: `
    <main class="phone">
      <div class="top"><strong>Na Régua</strong><nr-language /></div>
      <h1>{{ t().shops.title }}</h1>
      <label>{{ t().shops.search }} <input type="search" [(ngModel)]="text" (ngModelChange)="typed.next()"></label>
      @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
      @if (shops(); as found) {
        <ul>
          @for (shop of found; track shop.slug) {
            <li><a [routerLink]="['/b', shop.slug]"><strong>{{ shop.name }}</strong><span>{{ shop.city }}</span></a></li>
          } @empty { <li>{{ text ? t().shops.none : t().shops.empty }}</li> }
        </ul>
      }
      <p>{{ t().shops.owner }} <a routerLink="/sign-in">{{ t().shops.enter }}</a></p>
    </main>`,
  styles: `
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px }
    li a { display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 56px; padding: 8px 16px; background: var(--naregua-ruler); border-radius: 8px; text-decoration: none }
    li a:hover { background: var(--hover) }`,
})
export class ShopList {
  private readonly api = inject(Shops);
  protected readonly t = t;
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
