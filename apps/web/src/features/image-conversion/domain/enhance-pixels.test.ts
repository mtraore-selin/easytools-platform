import { expect, it } from "vitest";
import { enhancePixels } from "./enhance-pixels";

it("augmente le contraste autour des tons moyens et garde l’alpha", () => {
  const pixels = Uint8ClampedArray.of(64, 64, 64, 255, 192, 192, 192, 128, 40, 50, 60, 0);
  enhancePixels(pixels, 3, 1, { sharpness: 0, contrast: 100 });
  expect([...pixels]).toEqual([32, 32, 32, 255, 224, 224, 224, 128, 40, 50, 60, 0]);
});

it("renforce le détail au centre sans modifier les pixels de bord", () => {
  const pixels = new Uint8ClampedArray(3 * 3 * 4);
  for (let index = 0; index < 9; index++) pixels.set([90, 90, 90, 255], index * 4);
  pixels.set([120, 120, 120, 180], 4 * 4);
  enhancePixels(pixels, 3, 3, { sharpness: 100, contrast: 0 });
  expect([...pixels.subarray(16, 20)]).toEqual([150, 150, 150, 180]);
  expect([...pixels.subarray(0, 4)]).toEqual([90, 90, 90, 255]);
});

it("ignore les voisins transparents pour conserver les bords du sujet", () => {
  const pixels = new Uint8ClampedArray(3 * 3 * 4);
  pixels.set([100, 100, 100, 255], 4 * 4);
  enhancePixels(pixels, 3, 3, { sharpness: 100, contrast: 0 });
  expect([...pixels.subarray(16, 20)]).toEqual([100, 100, 100, 255]);
  expect([...pixels.subarray(0, 4)]).toEqual([0, 0, 0, 0]);
});

it("refuse les réglages hors plage et conserve les pixels à intensité nulle", () => {
  const pixels = Uint8ClampedArray.of(50, 100, 110, 255);
  expect(() => enhancePixels(pixels, 1, 1, { sharpness: -1, contrast: 0 })).toThrow("entre 0 et 100");
  enhancePixels(pixels, 1, 1, { sharpness: 0, contrast: 0 });
  expect([...pixels]).toEqual([50, 100, 110, 255]);
});
