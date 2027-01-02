type Unit = { label: string; symbol: string; scale: number; offset?: number };

export const groups: Record<string, Unit[]> = {
  Longueur: [
    { label: "Mètre", symbol: "m", scale: 1 }, { label: "Kilomètre", symbol: "km", scale: 1000 },
    { label: "Centimètre", symbol: "cm", scale: 0.01 }, { label: "Millimètre", symbol: "mm", scale: 0.001 },
    { label: "Pouce", symbol: "in", scale: 0.0254 }, { label: "Pied", symbol: "ft", scale: 0.3048 },
    { label: "Yard", symbol: "yd", scale: 0.9144 }, { label: "Mile", symbol: "mi", scale: 1609.344 },
  ],
  Masse: [
    { label: "Kilogramme", symbol: "kg", scale: 1 }, { label: "Gramme", symbol: "g", scale: 0.001 },
    { label: "Milligramme", symbol: "mg", scale: 0.000001 }, { label: "Tonne", symbol: "t", scale: 1000 },
    { label: "Livre", symbol: "lb", scale: 0.45359237 }, { label: "Once", symbol: "oz", scale: 0.028349523125 },
  ],
  Température: [
    { label: "Celsius", symbol: "°C", scale: 1 }, { label: "Fahrenheit", symbol: "°F", scale: 5 / 9, offset: 32 },
    { label: "Kelvin", symbol: "K", scale: 1, offset: 273.15 },
  ],
  Volume: [
    { label: "Litre", symbol: "L", scale: 1 }, { label: "Millilitre", symbol: "mL", scale: 0.001 },
    { label: "Centilitre", symbol: "cL", scale: 0.01 }, { label: "Mètre cube", symbol: "m³", scale: 1000 },
    { label: "Gallon américain", symbol: "gal US", scale: 3.785411784 },
  ],
  Surface: [
    { label: "Mètre carré", symbol: "m²", scale: 1 }, { label: "Hectare", symbol: "ha", scale: 10000 },
    { label: "Kilomètre carré", symbol: "km²", scale: 1000000 }, { label: "Centimètre carré", symbol: "cm²", scale: 0.0001 },
    { label: "Pied carré", symbol: "ft²", scale: 0.09290304 },
  ],
  Durée: [
    { label: "Heure", symbol: "h", scale: 3600 }, { label: "Minute", symbol: "min", scale: 60 },
    { label: "Seconde", symbol: "s", scale: 1 }, { label: "Milliseconde", symbol: "ms", scale: 0.001 },
    { label: "Jour", symbol: "j", scale: 86400 }, { label: "Semaine", symbol: "sem.", scale: 604800 },
  ],
  Vitesse: [
    { label: "Kilomètre par heure", symbol: "km/h", scale: 1 / 3.6 }, { label: "Mètre par seconde", symbol: "m/s", scale: 1 },
    { label: "Mile par heure", symbol: "mph", scale: 0.44704 }, { label: "Nœud", symbol: "kn", scale: 1.852 / 3.6 },
  ],
};

export function convert(value: number, from: Unit, to: Unit) {
  if (from === to) return value;
  const base = (value - (from.offset ?? 0)) * from.scale;
  const converted = base / to.scale + (to.offset ?? 0);
  // Éliminer les résidus de soustraction aux points zéro de température.
  return to.offset && Math.abs(converted) < 1e-12 ? 0 : converted;
}

export function parseValue(text: string) {
  const value = text.trim();
  if (!/^[+-]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(value)) return null;
  const number = Number(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(number) ? number : null;
}
