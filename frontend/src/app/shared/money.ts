export function price(cents: number): string {
  const digits = cents % 100 === 0 ? 0 : 2;
  return `R$ ${(cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** Reads "50", "50,5" or "1.250,00". Returns null when it isn't a price. */
export function parsePrice(text: string): number | null {
  const clean = text.replace(/R\$|\s/g, '');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(clean)) return null;
  const [whole, cents = ''] = clean.replace(/\./g, '').split(',');
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'));
}
