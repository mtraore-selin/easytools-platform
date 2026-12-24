import { expect, it } from "vitest";
import { adjustColors, defaultColors } from "./adjust-colors";

it("laisse les pixels intacts avec les réglages neutres", () => {
  const data = Uint8ClampedArray.of(160, 80, 40, 128);
  adjustColors(data, defaultColors);
  expect([...data]).toEqual([160, 80, 40, 128]);
});

it("ajuste la luminosité et la saturation en préservant l’alpha", () => {
  const data = Uint8ClampedArray.of(160, 80, 40, 128, 24, 48, 96, 0);
  adjustColors(data, { brightness: 50, saturation: -100 });
  expect([...data]).toEqual([174, 174, 174, 128, 24, 48, 96, 0]);
});

it("assombrit et renforce les couleurs sans dépasser la plage des pixels", () => {
  const data = Uint8ClampedArray.of(250, 50, 0, 255);
  adjustColors(data, { brightness: -50, saturation: 100 });
  expect([...data]).toEqual([128, 6, 0, 255]);
});

it("refuse les réglages qui sortent de la plage prévue", () => {
  expect(() => adjustColors(new Uint8ClampedArray(4), { brightness: 101, saturation: 0 })).toThrow(/entre/);
});
