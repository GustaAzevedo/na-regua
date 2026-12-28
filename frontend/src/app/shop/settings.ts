import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, Observable } from 'rxjs';
import { OwnerHeader } from '../account/owner-header';
import { t } from '../shared/language';
import { parsePrice, price } from '../shared/money';
import { problemCode, problemText } from '../shared/problem';
import { duration } from '../shared/time';
import { DayForm, Profile, Shop, quarterHours, suggestSlug, toDayForms, toPeriods } from './shop';
import { Shops } from './shops';

type Section = 'profile' | 'services' | 'hours';

@Component({
  selector: 'nr-settings',
  imports: [FormsModule, OwnerHeader],
  template: `
    <nr-owner-header [shop]="shop()?.profile?.name" />
    <main class="wide">
      <h1>{{ shop() ? t().settings.title : t().settings.newTitle }}</h1>
      @if (loadProblem()) { <p class="problem" role="alert">{{ loadProblem() }}</p> }
      @if (ready()) {
        <section aria-labelledby="profile-title">
          <h2 id="profile-title">{{ t().settings.shop }}</h2>
          @if (shop(); as current) {
            <p>{{ t().settings.link }} <a [href]="link(current)">{{ link(current) }}</a></p>
          }
          <form class="pairs" (ngSubmit)="saveProfile()">
            <label>{{ t().settings.name }} <input name="name" [(ngModel)]="profile.name" (ngModelChange)="nameChanged()" required maxlength="80"></label>
            <label>{{ t().settings.address }} <input name="slug" [(ngModel)]="profile.slug" (ngModelChange)="slugTouched = true" required maxlength="40" autocapitalize="off" spellcheck="false"></label>
            <label>{{ t().settings.phone }} <input name="phone" type="tel" [(ngModel)]="profile.phone" required></label>
            <label>{{ t().settings.city }} <input name="city" [(ngModel)]="profile.city" required maxlength="80"></label>
            <div class="end"><button class="btn" [disabled]="busy()">{{ shop() ? t().settings.saveShop : t().settings.createShop }}</button>
              <p role="status">{{ said('profile') }}</p></div>
          </form>
          @if (problem('profile'); as text) { <p class="problem" role="alert">{{ text }}</p> }
        </section>

        @if (shop(); as current) {
          <section aria-labelledby="services-title">
            <h2 id="services-title">{{ t().settings.services }}</h2>
            <ul>
              @for (service of current.services; track service.id) {
                <li class="row"><strong>{{ service.name }}</strong><span>{{ duration(service.durationMinutes) }}</span><span>{{ price(service.priceCents) }}</span>
                  <button type="button" class="link" [disabled]="busy()" [attr.aria-label]="t().settings.removeOne(service.name)" (click)="remove(service.id)">{{ t().settings.remove }}</button></li>
              } @empty { <li>{{ t().settings.noServices }}</li> }
            </ul>
            <form (ngSubmit)="addService()">
              <label>{{ t().settings.service }} <input name="service" [(ngModel)]="service.name" required maxlength="80"></label>
              <label>{{ t().settings.duration }} <select name="duration" [(ngModel)]="service.minutes">
                @for (option of durations; track option) { <option [ngValue]="option">{{ duration(option) }}</option> }
              </select></label>
              <label>{{ t().settings.price }} <input name="price" inputmode="decimal" [(ngModel)]="service.price" required [placeholder]="t().settings.priceExample"></label>
              <div class="end"><button class="btn" [disabled]="busy()">{{ t().settings.add }}</button><p role="status">{{ said('services') }}</p></div>
            </form>
            @if (problem('services'); as text) { <p class="problem" role="alert">{{ text }}</p> }
          </section>

          <section aria-labelledby="hours-title">
            <h2 id="hours-title">{{ t().settings.hours }}</h2>
            <form class="hours" (ngSubmit)="saveHours()">
              @for (day of days; track day.day) {
                <fieldset>
                  <legend class="sr">{{ t().weekdays[day.day] }}</legend>
                  <label class="check"><input type="checkbox" [name]="day.day + 'open'" [(ngModel)]="day.open"> {{ t().weekdays[day.day] }}</label>
                  @if (day.open) {
                    <span class="times"><select [name]="day.day + 'opens'" [(ngModel)]="day.opens" [attr.aria-label]="t().settings.opens">@for (time of times(day.opens); track time) { <option>{{ time }}</option> }</select> {{ t().settings.to }}
                      <select [name]="day.day + 'closes'" [(ngModel)]="day.closes" [attr.aria-label]="t().settings.closes">@for (time of times(day.closes); track time) { <option>{{ time }}</option> }</select></span>
                    <label class="check"><input type="checkbox" [name]="day.day + 'break'" [(ngModel)]="day.hasBreak"> {{ t().settings.break }}</label>
                    @if (day.hasBreak) {
                      <span class="times"><select [name]="day.day + 'bs'" [(ngModel)]="day.breakStart" [attr.aria-label]="t().settings.breakStart">@for (time of times(day.breakStart); track time) { <option>{{ time }}</option> }</select> {{ t().settings.to }}
                        <select [name]="day.day + 'be'" [(ngModel)]="day.breakEnd" [attr.aria-label]="t().settings.breakEnd">@for (time of times(day.breakEnd); track time) { <option>{{ time }}</option> }</select></span>
                    }
                  } @else { <span>{{ t().settings.closed }}</span> }
                </fieldset>
              }
              <div class="end"><button class="btn" [disabled]="busy()">{{ t().settings.saveHours }}</button><p role="status">{{ said('hours') }}</p></div>
            </form>
            @if (problem('hours'); as text) { <p class="problem" role="alert">{{ text }}</p> }
          </section>
        }
      }
    </main>`,
  styles: `
    section { display: grid; gap: 20px; max-width: 760px; margin-top: 56px }
    form { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 20px }
    .pairs { grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)) }
    .end { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 16px }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px }
    .row { display: grid; grid-template-columns: 1fr 80px 90px auto; align-items: center; gap: 12px; padding: 2px 16px; background: var(--naregua-ruler); border-radius: 8px }
    .hours { grid-template-columns: 1fr; gap: 6px }
    fieldset { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 24px; min-height: 60px; margin: 0; padding: 6px 16px; border: 0; background: var(--naregua-ruler); border-radius: 8px }
    fieldset > .check:first-of-type { width: 124px }
    .check { display: flex; align-items: center; gap: 10px; min-height: 48px }
    .check input { flex: none; width: 22px; height: 22px; min-height: 0; accent-color: var(--naregua-ink) }
    .times { display: inline-flex; align-items: center; gap: 8px }
    .times select { width: 96px; min-height: 48px; padding: 0 10px; border-color: var(--field-border) }
    .hours .end { margin-top: 14px }
    @media (max-width: 560px) { .row { grid-template-columns: 1fr auto auto } .row .link { grid-column: 1 / -1; justify-self: start } }`,
})
export class Settings {
  private readonly shops = inject(Shops);

  protected readonly shop = signal<Shop | null>(null);
  protected readonly ready = signal(false);
  protected readonly busy = signal(false);
  protected readonly loadProblem = signal('');
  private readonly message = signal<{ section: Section; text: () => string; failed: boolean } | null>(null);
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

  protected remove(id: string) {
    return this.run('services', () => t().settings.removed, () => this.shops.removeService(id));
  }

  protected saveHours() {
    return this.run('hours', () => t().settings.savedHours, () => this.shops.saveHours(toPeriods(this.days)));
  }

  private async load() {
    try {
      const shop = await firstValueFrom(this.shops.mine());
      this.shop.set(shop);
      this.profile = { ...shop.profile };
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
