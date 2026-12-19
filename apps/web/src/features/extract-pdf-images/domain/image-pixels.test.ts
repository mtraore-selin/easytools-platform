import { describe, expect, it } from "vitest";

import { monochromeToRgba, rgbToRgba } from "./image-pixels";

describe("conversion des pixels du PDF", () => {
  it("convertit le RGB en gardant les couleurs et en ajoutant un canal alpha opaque", () => {
    expect([...rgbToRgba(Uint8Array.of(10, 20, 30, 40, 50, 60), 2, 1)])
      .toEqual([10, 20, 30, 255, 40, 50, 60, 255]);
  });

  it("ignore les bits d’alignement à la fin de chaque ligne monochrome", () => {
    const white = [255, 255, 255, 255];
    const black = [0, 0, 0, 255];
    expect([...monochromeToRgba(Uint8Array.of(0xbf, 0x5f), 3, 2)])
      .toEqual([...white, ...black, ...white, ...black, ...white, ...black]);
  });
});
