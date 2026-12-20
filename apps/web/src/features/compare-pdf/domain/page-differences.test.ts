import { describe, expect, it } from "vitest";

import { markPixelDifferences } from "./page-differences";

describe("markPixelDifferences", () => {
  const original = Uint8ClampedArray.of(255, 255, 255, 255, 200, 0, 0, 255);
  const revised = Uint8ClampedArray.of(255, 255, 255, 255, 0, 0, 200, 255);

  it("distingue deux rendus identiques d’une modification visuelle", () => {
    expect(markPixelDifferences(original, original)).toBe(false);
    expect(markPixelDifferences(original, revised)).toBe(true);
  });

  it("surligne les pixels qui changent et laisse les autres transparents", () => {
    const mask = new Uint8ClampedArray(original.length);
    expect(markPixelDifferences(original, revised, mask)).toBe(true);
    expect([...mask]).toEqual([0, 0, 0, 0, 212, 29, 111, 180]);
  });
});
