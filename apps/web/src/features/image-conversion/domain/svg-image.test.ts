import { expect, it } from "vitest";

import { readSvgImage } from "./svg-image";

function svg(attributes: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}/>`;
}

it.each([
  ['width="120" height="60"', 120, 60],
  ['viewBox="-10 -20 640 400"', 640, 400],
  ['width="200px" height="100%" viewBox="0 0 640 320"', 200, 100],
  ['height="2in" viewBox="0 0 4 2"', 384, 192],
  ['width="100" height="50" style="width: 240px; height: 80px"', 240, 80],
  ["", 300, 150],
] as const)("détermine les dimensions pour %s", (attributes, width, height) => {
  expect(readSvgImage(svg(attributes))).toMatchObject({ width, height });
});

it("refuse un document avec une déclaration DOCTYPE avant de le parser", () => {
  expect(() => readSvgImage(`<!DOCTYPE svg>${svg("")}`)).toThrow("DOCTYPE");
});

it.each(["<html/>", "<svg xmlns='http://www.w3.org/2000/svg'><g></svg>"])(
  "refuse les documents invalides ou d’un autre type", (markup) => {
    expect(() => readSvgImage(markup)).toThrow("Impossible de lire ce SVG");
  },
);
