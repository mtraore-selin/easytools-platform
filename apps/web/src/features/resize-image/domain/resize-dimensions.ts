export interface ImageDimensions {
  readonly width: number;
  readonly height: number;
}

export function getResizeDimensions(original: ImageDimensions, axis: keyof ImageDimensions, value: string): ImageDimensions | null {
  if (!/^\d+$/.test(value)) return null;
  const pixels = Number(value);
  if (!Number.isSafeInteger(pixels) || pixels < 1) return null;
  const scale = pixels / original[axis];
  return {
    width: axis === "width" ? pixels : Math.max(1, Math.round(original.width * scale)),
    height: axis === "height" ? pixels : Math.max(1, Math.round(original.height * scale)),
  };
}
