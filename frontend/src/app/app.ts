import { Component } from '@angular/core';
import { RouterOutlet, Routes } from '@angular/router';
import { ownerOnly } from './account/session';

export const routes: Routes = [
  { path: '', title: 'Na Régua', loadComponent: () => import('./booking/shop-list').then((m) => m.ShopList) },
  { path: 'b/:slug', title: 'Agendar, Na Régua', loadComponent: () => import('./booking/book').then((m) => m.Book) },
  { path: 'cancelar/:id', title: 'Cancelar horário, Na Régua', loadComponent: () => import('./booking/cancel').then((m) => m.Cancel) },
  { path: 'entrar', title: 'Entrar, Na Régua', loadComponent: () => import('./account/sign-in').then((m) => m.SignIn) },
  { path: 'criar-conta', title: 'Criar conta, Na Régua', data: { creating: true }, loadComponent: () => import('./account/sign-in').then((m) => m.SignIn) },
  { path: 'agenda', title: 'Agenda, Na Régua', canActivate: [ownerOnly], loadComponent: () => import('./agenda/agenda').then((m) => m.Agenda) },
  { path: 'ajustes', title: 'Serviços e horários, Na Régua', canActivate: [ownerOnly], loadComponent: () => import('./shop/settings').then((m) => m.Settings) },
  { path: '**', redirectTo: '' },
];

@Component({ selector: 'nr-root', imports: [RouterOutlet], template: '<router-outlet />' })
export class App {}
