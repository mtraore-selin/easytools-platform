import { describe, expect, it } from "vitest";

import { parsePageSelection } from "./page-selection";

describe("parsePageSelection", () => {
  it("trie et déduplique les pages et plages", () => {
    expect(parsePageSelection(" 7, 2, 5 - 7, 2 ", 8)).toEqual({ pages: [2, 5, 6, 7] });
  });

  it("permet d’extraire toutes les pages quand les plages se recoupent", () => {
    expect(parsePageSelection("3-4, 1, 2-3", 4, "extract")).toEqual({ pages: [1, 2, 3, 4] });
  });

  it("décrit la saisie attendue pour une extraction vide", () => {
    expect(parsePageSelection("", 4, "extract").error).toMatch(/extraire/);
  });

  it.each(["", "2,,3", "2-1", "abc", "1.5", "0", "6", "1-5", "9".repeat(2001)])(
    "refuse la sélection %j",
    (selection) => expect(parsePageSelection(selection, 5)).toEqual({
      pages: [],
      error: expect.any(String),
    }),
  );
});
