import { describe, expect, it } from "vitest";

import { readPngDimensions } from "./png-dimensions";

const signature = [137, 80, 78, 71, 13, 10, 26, 10];
const header = Uint8Array.from([
  ...signature,
  0, 0, 0, 13, 73, 72, 68, 82,
  0, 0, 1, 64, 0, 0, 0, 240,
  8, 6, 0, 0, 0, 0, 0, 0, 0,
]);

describe("readPngDimensions", () => {
  it("lit les dimensions d’un en-tête PNG", () => {
    expect(readPngDimensions(header)).toEqual({ width: 320, height: 240 });
  });

  it("refuse un PNG tronqué, un autre type de fichier et une largeur nulle", () => {
    const zeroWidth = header.slice();
    zeroWidth.fill(0, 16, 20);
    for (const invalid of [header.slice(0, 24), new Uint8Array(33), zeroWidth]) {
      expect(() => readPngDimensions(invalid)).toThrow("Choisissez une image PNG valide.");
    }
  });
});
