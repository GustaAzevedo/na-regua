import { Component, DOCUMENT, effect, inject } from '@angular/core';
import { RouterOutlet, Routes } from '@angular/router';
import { ownerOnly } from './account/session';
import { followPages } from '../ui/focus';
import { locale, t } from './shared/language';
import { Texts } from './shared/texts';

const title = (page: keyof Texts['titles']) => () => `${t().titles[page]}, Na Régua`;

export const routes: Routes = [
  { path: '', title: 'Na Régua', loadComponent: () => import('./booking/shop-list').then((m) => m.ShopList) },
  { path: 'b/:slug', title: title('book'), loadComponent: () => import('./booking/book').then((m) => m.Book) },
  { path: 'cancel/:id', title: title('cancel'), loadComponent: () => import('./booking/cancel').then((m) => m.Cancel) },
  { path: 'sign-in', title: title('signIn'), loadComponent: () => import('./account/sign-in').then((m) => m.SignIn) },
  { path: 'sign-up', title: title('signUp'), data: { creating: true }, loadComponent: () => import('./account/sign-in').then((m) => m.SignIn) },
  { path: 'agenda', title: title('agenda'), canActivate: [ownerOnly], loadComponent: () => import('./agenda/agenda').then((m) => m.Agenda) },
  { path: 'settings', title: title('settings'), canActivate: [ownerOnly], loadComponent: () => import('./shop/settings').then((m) => m.Settings) },
  { path: '**', redirectTo: '' },
];

@Component({ selector: 'nr-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {
  constructor() {
    followPages();
    const page = inject(DOCUMENT).documentElement;
    // Screen readers choose the voice by this.
    effect(() => { page.lang = locale(); });
  }
}
