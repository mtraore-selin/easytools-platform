import { afterEach, expect, it, vi } from "vitest";
import { decodeRasterImage, encodeCanvasImage } from "../../image-conversion/infrastructure/raster-image";
import { compressImage } from "./compress-image";

vi.mock("../../image-conversion/infrastructure/raster-image", () => ({
  decodeRasterImage: vi.fn(),
  encodeCanvasImage: vi.fn(),
}));

afterEach(() => vi.resetAllMocks());

it.each([
  { name: "photo.JPG", signature: [255, 216], source: "jpg", format: "jpg", mime: "image/jpeg" },
  { name: "photo.PNG", signature: [137, 80, 78, 71], source: "png", format: "webp", mime: "image/webp" },
  { name: "photo.webp", signature: [82, 73, 70, 70], source: "webp", format: "webp", mime: "image/webp" },
])("compresse $source en $format et libère le bitmap", async ({ name, signature, source, format, mime }) => {
  const close = vi.fn();
  const bitmap = { width: 120, height: 80, close };
  vi.mocked(decodeRasterImage).mockResolvedValue(bitmap);
  vi.mocked(encodeCanvasImage).mockResolvedValue({ blob: new Blob(["a"], { type: mime }), width: 120, height: 80 });
  const file = new File([new Uint8Array(signature)], name);
  const { signal } = new AbortController();
  await expect(compressImage(file, "strong", signal)).resolves.toMatchObject({ name: `photo-compresse.${format}`, width: 120, height: 80 });
  expect(decodeRasterImage).toHaveBeenCalledWith(file, source, signal);
  expect(encodeCanvasImage).toHaveBeenCalledWith(bitmap, 120, 80, format, { alpha: format === "webp", quality: .55 }, signal);
  expect(close).toHaveBeenCalledOnce();
});

it("refuse un résultat qui n’est pas plus léger", async () => {
  const close = vi.fn();
  vi.mocked(decodeRasterImage).mockResolvedValue({ width: 2, height: 2, close });
  const file = new File([new Uint8Array([255, 216])], "photo.jpg");
  vi.mocked(encodeCanvasImage).mockResolvedValue({ blob: new Blob(["ab"]), width: 2, height: 2 });
  await expect(compressImage(file, "standard", new AbortController().signal)).resolves.toBeNull();
  expect(close).toHaveBeenCalledOnce();
});

it("refuse un fichier déguisé en image avant le décodage", async () => {
  const file = new File(["document"], "photo.png");
  await expect(compressImage(file, "standard", new AbortController().signal)).rejects.toThrow("JPG, PNG ou WebP valide");
  expect(decodeRasterImage).not.toHaveBeenCalled();
});
