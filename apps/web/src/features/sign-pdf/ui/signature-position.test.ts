import { expect, it } from "vitest";

import { pdfPlacement, signatureBox } from "./signature-position";

it("correspond à l’ancrage du bas à gauche en coordonnées PDF", () => {
  const view = { width: 400, height: 600, convertToPdfPoint: (x: number, y: number) => [x, 600 - y] };
  expect(pdfPlacement(2, view, { x: .5, y: .5, width: .25, height: .1 }))
    .toEqual({ pageNumber: 2, x: 200, y: 240, width: 100, height: 60, angle: 0 });
});

it("conserve l’orientation visuelle sur une page tournée", () => {
  const view = { width: 600, height: 400, convertToPdfPoint: (x: number, y: number) => [y, x] };
  expect(pdfPlacement(1, view, { x: .5, y: .5, width: .25, height: .1 }))
    .toEqual({ pageNumber: 1, x: 240, y: 300, width: 150, height: 40, angle: 90 });
});

it("maintient une signature haute dans le cadre de la page", () => {
  const box = signatureBox({ width: 600, height: 400 }, { width: 100, height: 250 }, 60, { x: 1, y: 1 });
  expect(box.height).toBeCloseTo(.3);
  expect(box.width).toBeCloseTo(.08);
  expect(box.x + box.width).toBeCloseTo(1);
  expect(box.y + box.height).toBeCloseTo(1);
});
