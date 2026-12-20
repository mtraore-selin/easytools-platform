import { describe, expect, it } from "vitest";

import { getRedactionPixels } from "./redaction-pixels";

describe("getRedactionPixels", () => {
  it("arrondit les bords vers l’extérieur pour recouvrir chaque pixel touché", () => {
    expect(getRedactionPixels({ left: 250, top: 100, right: 750, bottom: 900 }, 101, 103))
      .toEqual({ left: 25, top: 10, width: 51, height: 83 });
  });
});
