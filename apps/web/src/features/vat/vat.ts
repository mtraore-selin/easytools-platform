// Centimes et centièmes de point de pourcentage. Arrondir une seule fois
// pour garantir que le HT et la TVA s'additionnent au TTC affiché.
export function hundredths(text: string) {
  const value = text.trim();
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.replace(/\s/g, "").split(/[.,]/);
  if (whole.length > 12) return null;
  return BigInt(whole + fraction.padEnd(2, "0"));
}

export function calculateVat(amount: bigint, rate: bigint, includesVat: boolean) {
  const factor = 10000n + rate;
  const net = includesVat ? (amount * 10000n + factor / 2n) / factor : amount;
  const gross = includesVat ? amount : (amount * factor + 5000n) / 10000n;
  return { net, tax: gross - net, gross };
}
