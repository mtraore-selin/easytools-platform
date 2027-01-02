export type Rates = { date: string; rates: Record<string, number> };

export function parseRates(xml: string): Rates | null {
  const date = xml.match(/<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]>/)?.[1];
  if (!date || !Number.isFinite(Date.parse(date)) || !xml.includes("</gesmes:Envelope>")) return null;
  const rates: Record<string, number> = { EUR: 1 };
  for (const [, code, value] of xml.matchAll(/<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]\s*\/>/g)) {
    const rate = Number(value);
    if (!Number.isFinite(rate) || rate <= 0 || code in rates) return null;
    rates[code] = rate;
  }
  return rates.USD ? { date, rates } : null;
}

export function parseAmount(text: string) {
  const value = text.trim();
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,6})?$/.test(value)) return null;
  const amount = Number(value.replace(/\s/g, "").replace(",", "."));
  return amount < 1e12 ? amount : null;
}
