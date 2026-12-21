export interface EnhancementSettings {
  readonly sharpness: number;
  readonly contrast: number;
}

export const defaultEnhancement: EnhancementSettings = { sharpness: 35, contrast: 15 };

export function enhancePixels(data: Uint8ClampedArray, width: number, height: number, settings: EnhancementSettings): void {
  const { sharpness, contrast } = settings;
  if (![sharpness, contrast].every((value) => Number.isInteger(value) && value >= 0 && value <= 100)) {
    throw new Error("Choisissez une intensité de netteté et de contraste entre 0 et 100.");
  }
  if (!sharpness && !contrast) return;

  const luminance = new Uint8ClampedArray(width * height);
  for (let pixel = 0, index = 0; pixel < luminance.length; pixel++, index += 4) {
    luminance[pixel] = (54 * data[index] + 183 * data[index + 1] + 19 * data[index + 2]) / 256;
  }
  const sharpnessFactor = sharpness / 100;
  const contrastFactor = contrast / 200;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const index = pixel * 4;
      if (!data[index + 3]) continue;
      const original = luminance[pixel];
      let detail = 0;
      if (sharpnessFactor && x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const left = pixel - 1;
        const right = pixel + 1;
        const above = pixel - width;
        const below = pixel + width;
        // Transparent neighbours contribute less, avoiding dark fringes around silhouettes.
        const a = data[left * 4 + 3];
        const b = data[right * 4 + 3];
        const c = data[above * 4 + 3];
        const d = data[below * 4 + 3];
        const weight = a + b + c + d;
        if (weight) {
          const blurred = (a * luminance[left] + b * luminance[right] + c * luminance[above] + d * luminance[below]) / weight;
          const difference = original - blurred;
          if (Math.abs(difference) >= 3) detail = Math.max(-40, Math.min(40, difference)) * sharpnessFactor;
        }
      }
      const adjustment = (original - 128) * contrastFactor + detail;
      data[index] += adjustment;
      data[index + 1] += adjustment;
      data[index + 2] += adjustment;
    }
  }
}
