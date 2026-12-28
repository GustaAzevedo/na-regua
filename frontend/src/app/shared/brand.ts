import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The mark is a stretch of ruler with one time taken. */
@Component({
  selector: 'nr-brand',
  imports: [RouterLink],
  template: `
    <a routerLink="/"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#12263f" /><path d="M7 0v13M13 0v8M19 0v13M25 0v8" stroke="#cfe3f7" stroke-width="2" /><rect x="7" y="18" width="13" height="8" rx="2" fill="#f0604a" /></svg>Na Régua</a>`,
  styles: `
    a { display: inline-flex; align-items: center; gap: 12px; min-height: 44px; font-size: var(--text-lg); font-weight: 700; letter-spacing: -.02em; text-decoration: none }
    svg { width: 32px; height: 32px; border-radius: 8px; box-shadow: 0 0 0 1px rgb(255 255 255 / .12) }`,
})
export class Brand {}
