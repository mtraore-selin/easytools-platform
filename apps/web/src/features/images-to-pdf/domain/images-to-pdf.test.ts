import { expect, it } from "vitest";

import { getImagePageLayout, getSelectionError, readRasterImage } from "./images-to-pdf";

function imageFile(name = "photo.png", size = 1) {
  const file = new File(["image"], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
}

it("valide les formats et les limites cumulées de la sélection", () => {
  expect(getSelectionError([imageFile("photo.JPG"), imageFile("logo.png"), imageFile("illustration.webp")])).toBeUndefined();
  expect(getSelectionError([])).toContain("au moins une image");
  expect(getSelectionError(Array.from({ length: 21 }, () => imageFile()))).toContain("20 images");
  expect(getSelectionError([imageFile("document.pdf")])).toContain("document.pdf");
  expect(getSelectionError([imageFile("vide.png", 0)])).toContain("vide");
  expect(getSelectionError([imageFile("grand.png", 26 * 1024 * 1024)])).toContain("25 Mo");
  expect(getSelectionError(Array.from({ length: 3 }, () => imageFile("grand.png", 20 * 1024 * 1024)))).toContain("50 Mo");
});

it("inspecte les dimensions d’un PNG avant de le décoder", () => {
  const png = new Uint8Array(33);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  const view = new DataView(png.buffer);
  view.setUint32(8, 13);
  view.setUint32(12, 0x49484452);
  view.setUint32(16, 200);
  view.setUint32(20, 200);
  expect(readRasterImage(png)).toBe("image/png");
  view.setUint32(16, 4096);
  view.setUint32(20, 4096);
  expect(() => readRasterImage(png)).toThrow("16 millions de pixels");
  expect(() => readRasterImage(new Uint8Array([37, 80, 68, 70]))).toThrow("Impossible de lire l’image");
});

it.each([[640, 200], [200, 640], [500, 500]])(
  "centre une image %s × %s sur une page adaptée, sans recadrage",
  (width, height) => {
    const page = getImagePageLayout(width, height);
    expect(page.pageWidth > page.pageHeight).toBe(width > height);
    expect(page.image.width / page.image.height).toBeCloseTo(width / height);
    expect(2 * page.image.x + page.image.width).toBeCloseTo(page.pageWidth);
    expect(2 * page.image.y + page.image.height).toBeCloseTo(page.pageHeight);
    expect(Math.min(page.image.x, page.image.y)).toBeCloseTo(24);
  },
);
