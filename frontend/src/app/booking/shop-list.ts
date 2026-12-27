import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, EMPTY, startWith, Subject, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { problemText } from '../shared/problem';
import { Profile } from '../shop/shop';
import { Shops } from '../shop/shops';

@Component({
  selector: 'nr-shop-list',
  imports: [FormsModule, RouterLink],
  template: `
    <main class="phone">
      <strong>Na Régua</strong>
      <h1>Onde você corta?</h1>
      <label>Barbearia ou cidade <input type="search" [(ngModel)]="text" (ngModelChange)="typed.next()"></label>
      @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
      @if (shops(); as found) {
        <ul>
          @for (shop of found; track shop.slug) {
            <li><a [routerLink]="['/b', shop.slug]"><strong>{{ shop.name }}</strong><span>{{ shop.city }}</span></a></li>
          } @empty { <li>{{ text ? 'Nenhuma barbearia com esse nome ou cidade.' : 'Ainda não há barbearias aqui.' }}</li> }
        </ul>
      }
      <p>Tem uma barbearia? <a routerLink="/entrar">Entre na sua agenda</a></p>
    </main>`,
  styles: `
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px }
    li a { display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 56px; padding: 8px 16px; background: var(--naregua-ruler); border-radius: 8px; text-decoration: none }
    li a:hover { background: var(--hover) }`,
})
export class ShopList {
  private readonly api = inject(Shops);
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
