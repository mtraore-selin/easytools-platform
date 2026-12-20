import { describe, expect, it } from "vitest";

import { readJpegDimensions } from "./jpeg-dimensions";

describe("readJpegDimensions", () => {
  it("ignore une section de métadonnées et lit les dimensions d’un JPEG progressif", () => {
    const data = Uint8Array.of(
      0xff, 0xd8,
      0xff, 0xe1, 0, 4, 0xff, 0xc0,
      0xff, 0xff, 0xc2, 0, 11, 8, 0, 60, 0, 120, 1, 1, 0x11, 0,
    );
    expect(readJpegDimensions(data)).toEqual({ width: 120, height: 60 });
  });

  it.each([
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47),
    Uint8Array.of(0xff, 0xd8, 0xff, 0xc0, 0, 11, 8),
    Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0, 1),
  ])("rejette un en-tête invalide ou incomplet", (bytes) => {
    expect(() => readJpegDimensions(bytes)).toThrow("Choisissez une image JPEG valide.");
  });
});
