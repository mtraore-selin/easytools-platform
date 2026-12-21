import { expect, it } from "vitest";
import { getResizeDimensions } from "./resize-dimensions";

it("recalcule l’autre dimension d’après la taille d’origine", () => {
  const image = { width: 640, height: 400 };
  expect(getResizeDimensions(image, "width", "320")).toEqual({ width: 320, height: 200 });
  expect(getResizeDimensions(image, "height", "100")).toEqual({ width: 160, height: 100 });
  expect(getResizeDimensions(image, "height", "333")).toEqual({ width: 533, height: 333 });
  expect(getResizeDimensions({ width: 640, height: 1 }, "width", "1")).toEqual({ width: 1, height: 1 });
});

it.each(["", "0", "-1", "3.5", "1e2", "99999999999999999999"])("refuse la valeur %j", (value) => {
  expect(getResizeDimensions({ width: 640, height: 400 }, "width", value)).toBeNull();
});
