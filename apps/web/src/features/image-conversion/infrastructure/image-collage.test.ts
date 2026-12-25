import { expect, it, vi } from "vitest";
import { getCollageLayout, paintCollage } from "./image-collage";

it("centre les images sans recadrage avec des tailles différentes", () => {
  const first = { width: 120, height: 80 } as ImageBitmap;
  const second = { width: 100, height: 140 } as ImageBitmap;
  const drawImage = vi.fn();
  const canvas = { width: 220, height: 140 };
  const context = {
    canvas, drawImage, clearRect: vi.fn(), save: vi.fn(), scale: vi.fn(), restore: vi.fn(),
  } as unknown as CanvasRenderingContext2D;

  const horizontal = getCollageLayout(first, second, "horizontal");
  expect(horizontal).toMatchObject({ outputWidth: 220, outputHeight: 140 });
  paintCollage(context, [first, second], horizontal);
  expect(drawImage.mock.calls).toEqual([[first, 0, 30], [second, 120, 0]]);
  drawImage.mockClear();

  const vertical = getCollageLayout(second, first, "vertical");
  expect(vertical).toMatchObject({ outputWidth: 120, outputHeight: 220 });
  paintCollage(context, [second, first], vertical);
  expect(drawImage.mock.calls).toEqual([[second, 10, 0], [first, 0, 140]]);
});

it("respecte les limites de l’export en réduisant les deux axes", () => {
  const side = { width: 4000, height: 4000 };
  const layout = getCollageLayout(side, side, "horizontal");
  expect(layout.outputWidth * layout.outputHeight).toBeLessThanOrEqual(16_000_000);
  expect(layout.outputWidth / layout.outputHeight).toBeCloseTo(2);
  const panorama = { width: 8192, height: 500 };
  expect(getCollageLayout(panorama, panorama, "horizontal"))
    .toMatchObject({ outputWidth: 8192, outputHeight: 250 });
});

it("recadre l’export sur les images déplacées, y compris à des coordonnées négatives", () => {
  const first = { width: 120, height: 80 };
  const second = { width: 100, height: 140 };
  const layout = getCollageLayout(first, second, "horizontal", [{ x: -18, y: -38 }, { x: 8, y: 3 }]);
  expect(layout.origin).toEqual({ x: -18, y: -8 });
  expect(layout.positions).toEqual([{ x: -18, y: -8 }, { x: 128, y: 3 }]);
  expect(layout).toMatchObject({ outputWidth: 246, outputHeight: 151 });
});
