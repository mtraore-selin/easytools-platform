import { expect, it } from "vitest";
import { grayscalePixels } from "./grayscale-pixels";

it("convertit les couleurs en niveaux de gris et conserve l’alpha", () => {
  const pixels = Uint8ClampedArray.of(
    255, 0, 0, 255,
    0, 255, 0, 128,
    0, 0, 255, 255,
    100, 140, 180, 0,
    120, 120, 120, 255,
  );
  grayscalePixels(pixels);
  expect([...pixels]).toEqual([
    54, 54, 54, 255,
    182, 182, 182, 128,
    19, 19, 19, 255,
    100, 140, 180, 0,
    120, 120, 120, 255,
  ]);
});
