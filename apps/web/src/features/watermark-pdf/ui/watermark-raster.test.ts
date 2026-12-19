import { afterEach, expect, it, vi } from "vitest";

import { createWatermarkRaster, encodeWatermark } from "./watermark-raster";

afterEach(() => vi.restoreAllMocks());

it("rend un texte incliné et borne la taille du canevas", async () => {
  const context = {
    measureText: vi.fn().mockReturnValue({
      width: 4000, actualBoundingBoxLeft: 2000, actualBoundingBoxRight: 2000,
      actualBoundingBoxAscent: 55, actualBoundingBoxDescent: 45,
    }),
    translate: vi.fn(), scale: vi.fn(), rotate: vi.fn(), fillText: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
    callback(new Blob(["PNG"], { type: "image/png" }));
  });
  const raster = createWatermarkRaster(" Brouillon ", -30)!;
  expect(raster.width).toBeLessThanOrEqual(1024);
  expect(raster.height).toBeGreaterThan(100);
  expect(context.rotate).toHaveBeenCalledWith(-Math.PI / 6);
  expect(context.fillText).toHaveBeenCalledWith("Brouillon", 0, 5);
  expect((await encodeWatermark(raster)).byteLength).toBe(3);
});

it("ignore le texte vide", () => {
  expect(createWatermarkRaster("   ", 0)).toBeNull();
});
