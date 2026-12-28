import { locale } from './language';

export function price(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2;
  return `R$ ${(cents / 100).toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Reads "50", "50,5", "1.250,00" or "1,250.00". Returns null when it isn't a price. */
export function parsePrice(text: string): number | null {
  const parts = /^(\d+|\d{1,3}(?:,\d{3})+(?!,)|\d{1,3}(?:\.\d{3})+(?!\.))(?:[.,](\d{1,2}))?$/.exec(text.replace(/R\$|\s/g, ''));
  if (!parts) return null;
  return Number(parts[1]!.replace(/\D/g, '')) * 100 + Number((parts[2] ?? '').padEnd(2, '0'));
}
