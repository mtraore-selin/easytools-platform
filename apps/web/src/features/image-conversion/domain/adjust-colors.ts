export interface ColorSettings {
  readonly brightness: number;
  readonly saturation: number;
}

export const defaultColors: ColorSettings = { brightness: 0, saturation: 0 };

export function adjustColors(data: Uint8ClampedArray, { brightness, saturation }: ColorSettings): void {
  if (![brightness, saturation].every((value) => Number.isInteger(value) && value >= -100 && value <= 100)) {
    throw new Error("Choisissez une luminosité et une saturation entre −100 et 100.");
  }
  if (!brightness && !saturation) return;

  const saturationFactor = 1 + saturation / 100;
  const brightnessFactor = 1 - Math.abs(brightness) / 100;
  const highlight = brightness > 0 ? brightness / 100 * 255 : 0;
  for (let index = 0; index < data.length; index += 4) {
    if (!data[index + 3]) continue;
    const gray = (54 * data[index] + 183 * data[index + 1] + 19 * data[index + 2]) / 256;
    for (let channel = index; channel < index + 3; channel++) {
      const saturated = Math.min(255, Math.max(0, gray + (data[channel] - gray) * saturationFactor));
      data[channel] = saturated * brightnessFactor + highlight;
    }
  }
}
