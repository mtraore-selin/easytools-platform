import { afterEach, expect, it, vi } from "vitest";
import { decodeRasterImage, encodeCanvasImage } from "../../image-conversion/infrastructure/raster-image";
import { resizeImageBatch } from "./resize-image-batch";

vi.mock("../../image-conversion/infrastructure/raster-image", async (importOriginal) => ({
  ...await importOriginal<typeof import("../../image-conversion/infrastructure/raster-image")>(),
  decodeRasterImage: vi.fn(),
  encodeCanvasImage: vi.fn(),
}));

afterEach(() => vi.resetAllMocks());

it("traite chaque bitmap une seule fois et le ferme même si son export échoue", async () => {
  const [first, second, third] = [1, 2, 3].map((index) =>
    new File([Uint8Array.of(255, 216)], `photo-${index}.jpg`));
  const landscape = { width: 200, height: 100, close: vi.fn() };
  const exact = { width: 50, height: 100, close: vi.fn() };
  const portrait = { width: 200, height: 800, close: vi.fn() };
  vi.mocked(decodeRasterImage).mockResolvedValueOnce(landscape).mockResolvedValueOnce(exact).mockResolvedValueOnce(portrait);
  vi.mocked(encodeCanvasImage).mockResolvedValueOnce({
    blob: new Blob(["réduite"], { type: "image/jpeg" }), width: 100, height: 50,
  }).mockRejectedValueOnce(new Error("Export impossible."));
  const { signal } = new AbortController();
  const { results } = await resizeImageBatch([first, second, third], "100", signal, vi.fn());
  expect(results).toEqual([
    { kind: "resized", width: 100, height: 50 },
    { kind: "original" },
    { kind: "error", message: "Export impossible." },
  ]);
  expect(vi.mocked(decodeRasterImage).mock.calls).toEqual([first, second, third].map((file) => [file, "jpg", signal]));
  expect(encodeCanvasImage).toHaveBeenNthCalledWith(1, landscape, 100, 50, "jpg", { alpha: false, quality: .92 }, signal);
  expect(encodeCanvasImage).toHaveBeenNthCalledWith(2, portrait, 25, 100, "jpg", { alpha: false, quality: .92 }, signal);
  expect(encodeCanvasImage).toHaveBeenCalledTimes(2);
  for (const bitmap of [landscape, exact, portrait]) expect(bitmap.close).toHaveBeenCalledOnce();
});

it("refuse une limite invalide avant de décoder les fichiers", async () => {
  const file = new File([Uint8Array.of(255, 216)], "photo.jpg");
  await expect(resizeImageBatch([file], "8193", new AbortController().signal, vi.fn()))
    .rejects.toThrow("Saisissez une taille maximale valide.");
  expect(decodeRasterImage).not.toHaveBeenCalled();
});
