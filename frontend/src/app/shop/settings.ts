import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { focusLater } from '../../ui/focus';
import { Icon } from '../../ui/icon';
import { OwnerShell } from '../account/owner-shell';
import { phoneText, toneOf } from '../agenda/day';
import { t } from '../shared/language';
import { parsePrice, price } from '../shared/money';
import { problemCode, problemText } from '../shared/problem';
import { duration } from '../shared/time';
import { DayForm, Profile, Shop, quarterHours, suggestSlug, toDayForms, toPeriods } from './shop';
import { Shops } from './shops';

type Section = 'profile' | 'services' | 'hours';

@Component({
  selector: 'nr-settings',
  imports: [FormsModule, Icon, OwnerShell],
  template: `
    <nr-owner-shell class="with-tools" [shop]="shop()?.profile">
      <div class="page">
        <h1>{{ shop() ? t().settings.title : t().settings.newTitle }}</h1>
        @if (loadProblem()) { <p class="alert" role="alert"><ui-icon name="warning" />{{ loadProblem() }}</p> }
        @if (ready()) {
          <section class="card" aria-labelledby="profile-title">
            <header><h2 id="profile-title">{{ t().settings.shop }}</h2>
              @if (shop(); as current) { <p class="quiet small">{{ t().settings.link }} <a [href]="link(current)">{{ link(current) }}</a></p> }</header>
            <form class="pairs" (ngSubmit)="saveProfile()">
              <label class="field">{{ t().settings.name }} <input class="input" name="name" [(ngModel)]="profile.name" (ngModelChange)="nameChanged()" required maxlength="80"></label>
              <label class="field">{{ t().settings.address }} <input class="input" name="slug" [(ngModel)]="profile.slug" (ngModelChange)="slugTouched = true" required maxlength="40" autocapitalize="off" spellcheck="false"></label>
              <label class="field">{{ t().settings.phone }} <input class="input" name="phone" type="tel" [(ngModel)]="profile.phone" required [placeholder]="t().book.phoneExample"></label>
              <label class="field">{{ t().settings.city }} <input class="input" name="city" [(ngModel)]="profile.city" required maxlength="80"></label>
              @if (problem('profile'); as text) { <p class="alert" role="alert"><ui-icon name="warning" />{{ text }}</p> }
              <div class="end"><button class="btn" [attr.aria-disabled]="busy() || null">{{ shop() ? t().settings.saveShop : t().settings.createShop }}</button>
                <p class="said" role="status">{{ said('profile') }}</p></div>
            </form>
          </section>

          @if (shop(); as current) {
            <section class="card" aria-labelledby="services-title">
              <header><h2 id="services-title" tabindex="-1">{{ t().settings.services }}</h2></header>
              <ul>
                @for (service of current.services; track service.id) {
                  <li>
                    @if (removing() === service.id) {
                      <p>{{ t().settings.sureRemove(service.name) }}</p>
                      <button type="button" class="btn soft" (click)="keep(service.id)">{{ t().settings.keep }}</button>
                      <button type="button" class="btn danger" [attr.aria-disabled]="busy() || null" (click)="remove(service.id)">{{ t().settings.remove }}</button>
                    } @else {
                      <i [style.background]="'var(--tone-' + tone(service.name) + '-bar)'"></i><strong>{{ service.name }}</strong>
                      <span class="quiet num">{{ duration(service.durationMinutes) }}</span><span class="num price">{{ price(service.priceCents) }}</span>
                      <button type="button" class="icon-btn" [attr.aria-label]="t().settings.removeOne(service.name)" [attr.data-id]="service.id" (click)="ask(service.id)"><ui-icon name="trash" /></button>
                    }
                  </li>
                } @empty { <li class="quiet">{{ t().settings.noServices }}</li> }
              </ul>
              <form class="add" (ngSubmit)="addService()">
                <label class="field">{{ t().settings.service }} <input class="input" name="service" [(ngModel)]="service.name" required maxlength="80"></label>
                <label class="field">{{ t().settings.duration }} <select class="input" name="duration" [(ngModel)]="service.minutes">
                  @for (option of durations; track option) { <option [ngValue]="option">{{ duration(option) }}</option> }
                </select></label>
                <label class="field">{{ t().settings.price }} <input class="input" name="price" inputmode="decimal" [(ngModel)]="service.price" required [placeholder]="t().settings.priceExample"></label>
                @if (problem('services'); as text) { <p class="alert" role="alert"><ui-icon name="warning" />{{ text }}</p> }
                <div class="end"><button class="btn" [attr.aria-disabled]="busy() || null"><ui-icon name="plus" />{{ t().settings.add }}</button><p class="said" role="status">{{ said('services') }}</p></div>
              </form>
            </section>

            <section class="card" aria-labelledby="hours-title">
              <header><h2 id="hours-title">{{ t().settings.hours }}</h2></header>
              <form (ngSubmit)="saveHours()">
                @for (day of days; track day.day) {
                  <fieldset [class.off]="!day.open">
                    <legend class="sr">{{ t().weekdays[day.day] }}</legend>
                    <label class="name"><input class="switch" type="checkbox" role="switch" [name]="day.day + 'open'" [(ngModel)]="day.open"> {{ t().weekdays[day.day] }}</label>
                    @if (day.open) {
                      <span class="range"><select class="input" [name]="day.day + 'opens'" [(ngModel)]="day.opens" [attr.aria-label]="t().settings.opens">@for (time of times(day.opens); track time) { <option>{{ time }}</option> }</select> <span>{{ t().settings.to }}</span> <select class="input" [name]="day.day + 'closes'" [(ngModel)]="day.closes" [attr.aria-label]="t().settings.closes">@for (time of times(day.closes); track time) { <option>{{ time }}</option> }</select></span>
                      <label class="name break"><input class="switch" type="checkbox" role="switch" [name]="day.day + 'break'" [(ngModel)]="day.hasBreak"> {{ t().settings.break }}</label>
                      @if (day.hasBreak) {
                        <span class="range"><select class="input" [name]="day.day + 'bs'" [(ngModel)]="day.breakStart" [attr.aria-label]="t().settings.breakStart">@for (time of times(day.breakStart); track time) { <option>{{ time }}</option> }</select> <span>{{ t().settings.to }}</span> <select class="input" [name]="day.day + 'be'" [(ngModel)]="day.breakEnd" [attr.aria-label]="t().settings.breakEnd">@for (time of times(day.breakEnd); track time) { <option>{{ time }}</option> }</select></span>
                      }
                      <button type="button" class="icon-btn" [attr.aria-label]="t().settings.copyDay(t().weekdays[day.day])" [title]="t().settings.copyDay(t().weekdays[day.day])" (click)="copy(day)"><ui-icon name="copy" /></button>
                    } @else { <span class="quiet">{{ t().settings.closed }}</span> }
                  </fieldset>
                }
                @if (problem('hours'); as text) { <p class="alert" role="alert"><ui-icon name="warning" />{{ text }}</p> }
                <div class="end"><button class="btn" [attr.aria-disabled]="busy() || null">{{ t().settings.saveHours }}</button><p class="said" role="status">{{ said('hours') }}</p></div>
              </form>
            </section>
          }
        }
      </div>
    </nr-owner-shell>`,
  styles: `
    .page { display: grid; align-content: start; gap: 24px; width: 100%; max-width: 1200px; padding: 20px 0 48px }
    h1 { font-size: var(--text-xl); line-height: 1.33; min-height: 44px; display: flex; align-items: center }
    section { padding: 24px }
    section header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 24px; margin-bottom: 20px }
    .pairs, .add { display: grid; gap: 20px }
    .pairs { grid-template-columns: 1fr 1fr }
    .add { grid-template-columns: 2fr 1fr 1fr; padding-top: 24px }
    .alert, .end { grid-column: 1 / -1 }
    .end { display: flex; flex-wrap: wrap; align-items: center; gap: 16px }
    .said { color: var(--good); font-size: var(--text-sm); font-weight: 600 }
    li { display: flex; align-items: center; gap: 16px; min-height: 60px; padding: 8px 0; border-bottom: 1px solid var(--line) }
    li i { flex: none; width: 12px; height: 12px; border-radius: 50% }
    li strong, li p { margin-right: auto }
    .price { min-width: 72px; font-weight: 600; text-align: right }
    fieldset { display: flex; align-items: center; gap: 24px; min-height: 68px; border-bottom: 1px solid var(--line) }
    .name { display: flex; align-items: center; gap: 12px; flex: none; width: 152px; min-height: 44px; font-size: var(--text-sm); font-weight: 600; cursor: pointer }
    .break { width: auto; margin-left: auto; font-weight: 500 }
    .range { display: flex; align-items: center; gap: 8px; font-size: var(--text-sm) }
    .range .input { width: 96px; min-height: 44px; padding: 0 28px 0 12px; background-position: right 16px center, right 12px center; font-variant-numeric: tabular-nums }
    .off .name { color: var(--quiet) }
    form > .alert, form > .end { margin-top: 20px }
    .pairs > *, .add > * { margin-top: 0 !important }
    @media (max-width: 1240px) { fieldset { flex-wrap: wrap; gap: 4px 16px; padding: 12px 0 } .break { margin-left: 0 } fieldset .icon-btn { margin-left: auto } }
    @media (max-width: 480px) { .page { margin-top: 52px } }
    @media (max-width: 899px) {
      .page { padding: 12px 0 88px; gap: 16px }
      section { padding: 20px 16px }
      .pairs, .add { grid-template-columns: 1fr }
      li { flex-wrap: wrap; gap: 4px 12px }
      li p { width: 100% }
      fieldset .name:not(.break) { width: calc(100% - 64px) }
      fieldset .icon-btn { order: -1; margin: 0 }
      fieldset .name:first-of-type { order: -2 }
    }`,
})
export class Settings {
  private readonly shops = inject(Shops);

  protected readonly shop = signal<Shop | null>(null);
  protected readonly ready = signal(false);
  protected readonly busy = signal(false);
  protected readonly loadProblem = signal('');
  private readonly message = signal<{ section: Section; text: () => string; failed: boolean } | null>(null);
  private readonly later = focusLater();
  protected readonly t = t;
  protected readonly durations = Array.from({ length: 16 }, (_, i) => (i + 1) * 15);
  protected readonly duration = duration;
  /** A list instead of a time field, which shows AM and PM when the browser is in English. */
  protected readonly times = quarterHours;
  protected readonly price = price;

  protected profile: Profile = { slug: '', name: '', phone: '', city: '', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
  protected service = { name: '', minutes: 45, price: '' };
  protected days: DayForm[] = toDayForms([]);
  protected slugTouched = false;
  /** The service waiting for a yes before it leaves. */
  protected readonly removing = signal('');

  constructor() {
    void this.load();
  }

  protected said(section: Section): string {
    const message = this.message();
    return message?.section === section && !message.failed ? message.text() : '';
  }

  protected problem(section: Section): string {
    const message = this.message();
    return message?.section === section && message.failed ? message.text() : '';
  }

  protected link(shop: Shop): string {
    return `${location.origin}/b/${shop.profile.slug}`;
  }

  protected tone(service: string): number {
    return toneOf(service, this.shop()!.services);
  }

  protected copy(from: DayForm) {
    this.days = this.days.map((day) => (day.open ? { ...from, day: day.day } : day));
    this.message.set({ section: 'hours', text: () => t().settings.copied, failed: false });
  }

  protected nameChanged() {
    if (!this.shop() && !this.slugTouched) this.profile.slug = suggestSlug(this.profile.name);
  }

  protected saveProfile() {
    return this.run('profile', () => t().settings.savedShop, () => this.shops.saveProfile(this.profile));
  }

  protected async addService() {
    const priceCents = parsePrice(this.service.price);
    if (priceCents === null) {
      this.message.set({ section: 'services', text: () => t().settings.badPrice, failed: true });
      return;
    }
    const { name, minutes: durationMinutes } = this.service;
    if (await this.run('services', () => t().settings.added, () => this.shops.addService({ name, durationMinutes, priceCents }))) {
      this.service = { name: '', minutes: 45, price: '' };
    }
  }

  protected ask(id: string) {
    this.removing.set(id);
    this.later('li .btn.soft');
  }

  protected keep(id: string) {
    this.removing.set('');
    this.later(`[data-id="${id}"]`);
  }

  protected async remove(id: string) {
    if (await this.run('services', () => t().settings.removed, () => this.shops.removeService(id))) this.later('#services-title');
  }

  protected saveHours() {
    return this.run('hours', () => t().settings.savedHours, () => this.shops.saveHours(toPeriods(this.days)));
  }

  private async load() {
    try {
      const shop = await firstValueFrom(this.shops.mine());
      this.shop.set(shop);
      this.profile = { ...shop.profile, phone: phoneText(shop.profile.phone) };
      this.days = toDayForms(shop.hours);
      this.ready.set(true);
    } catch (error) {
      if (problemCode(error) === 'SHOP_NOT_FOUND') this.ready.set(true);
      else this.loadProblem.set(problemText(error));
    }
  }

  private async run(section: Section, done: () => string, action: () => Observable<Shop>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    this.message.set(null);
    try {
      this.shop.set(await firstValueFrom(action()));
      this.message.set({ section, text: done, failed: false });
      return true;
    } catch (error) {
      this.message.set({ section, text: () => problemText(error), failed: true });
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
