export function rgbToRgba(data: Uint8Array | Uint8ClampedArray, width: number, height: number) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let source = 0, target = 0; target < rgba.length; source += 3, target += 4) {
    rgba[target] = data[source];
    rgba[target + 1] = data[source + 1];
    rgba[target + 2] = data[source + 2];
    rgba[target + 3] = 255;
  }
  return rgba;
}

export function monochromeToRgba(data: Uint8Array | Uint8ClampedArray, width: number, height: number) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const rowBytes = Math.ceil(width / 8);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const shade = ((data[y * rowBytes + (x >> 3)] >> (7 - (x % 8))) & 1) * 255;
      const offset = (y * width + x) * 4;
      rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = shade;
      rgba[offset + 3] = 255;
    }
  }
  return rgba;
}
