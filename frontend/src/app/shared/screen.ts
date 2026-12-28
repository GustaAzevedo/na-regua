import { DestroyRef, inject, signal } from '@angular/core';

/** Whether there is room for things side by side. Follows the window. */
export function wideScreen() {
  const screen = globalThis.matchMedia?.('(min-width: 900px)');
  const wide = signal(screen?.matches ?? true);
  const measure = () => wide.set(screen!.matches);
  screen?.addEventListener('change', measure);
  inject(DestroyRef).onDestroy(() => screen?.removeEventListener('change', measure));
  return wide.asReadonly();
}
