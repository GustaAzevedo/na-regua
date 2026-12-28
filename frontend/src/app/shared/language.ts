import { Component, computed, signal } from '@angular/core';
import { TEXTS } from './texts';

export type Language = keyof typeof TEXTS;

const SAVED = 'naregua.language';
const NAMES: Record<Language, string> = { en: 'English', pt: 'Português' };

/** The last choice, or Portuguese for browsers in Portuguese, or English. */
export function firstLanguage(saved: string | null, browser: string): Language {
  if (saved === 'en' || saved === 'pt') return saved;
  return browser.toLowerCase().startsWith('pt') ? 'pt' : 'en';
}

function saved(): string | null {
  try {
    return localStorage.getItem(SAVED);
  } catch {
    return null; // Some private windows don't keep anything.
  }
}

export const language = signal<Language>(firstLanguage(saved(), navigator.language));
export const t = computed(() => TEXTS[language()]);
export const locale = computed(() => (language() === 'pt' ? 'pt-BR' : 'en-US'));

@Component({
  selector: 'nr-language',
  template: `
    <select [attr.aria-label]="t().language" (change)="choose($event)">
      @for (option of options; track option) { <option [value]="option" [attr.lang]="option" [selected]="option === language()">{{ names[option] }}</option> }
    </select>`,
  styles: `
    select { width: auto; field-sizing: content; min-height: 48px; padding: 0; border: 0; background: none; font: 500 16px/1.3 "Host Grotesk", system-ui, sans-serif; cursor: pointer }`,
})
export class LanguagePicker {
  protected readonly t = t;
  protected readonly language = language;
  protected readonly names = NAMES;
  protected readonly options = Object.keys(NAMES) as Language[];

  protected choose(event: Event) {
    const chosen = (event.target as HTMLSelectElement).value as Language;
    language.set(chosen);
    try {
      localStorage.setItem(SAVED, chosen);
    } catch {
      // The choice lasts until the page closes.
    }
  }
}
