export function grayscalePixels(data: Uint8ClampedArray): void {
  for (let index = 0; index < data.length; index += 4) {
    if (!data[index + 3]) continue;
    const gray = (54 * data[index] + 183 * data[index + 1] + 19 * data[index + 2]) / 256;
    data[index] = data[index + 1] = data[index + 2] = gray;
  }
}
