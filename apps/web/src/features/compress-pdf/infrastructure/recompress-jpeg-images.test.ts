import { PDFDocument, PDFName, PDFNumber, PDFRawStream } from "pdf-lib";
import { afterEach, describe, expect, it, vi } from "vitest";

import { recompressJpegImages } from "./recompress-jpeg-images";

function jpegHeader(width: number, height: number, length: number): ArrayBuffer {
  const bytes = new Uint8Array(length);
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3]);
  return bytes.buffer;
}

async function fixture() {
  const document = await PDFDocument.create();
  const image = document.context.stream(new Uint8Array(jpegHeader(2000, 1000, 128)), {
    Subtype: "Image",
    Filter: "DCTDecode",
    ColorSpace: "DeviceRGB",
    Width: 2000,
    Height: 1000,
    BitsPerComponent: 8,
  });
  const ref = document.context.register(image);
  return { document, image, ref };
}

function mockCanvas(outputLength = 32) {
  const close = vi.fn();
  const decode = vi.fn().mockResolvedValue({ width: 2000, height: 1000, close });
  vi.stubGlobal("createImageBitmap", decode);
  vi.stubGlobal("OffscreenCanvas", class {
    getContext() { return { drawImage: vi.fn() }; }
    async convertToBlob() {
      return new Blob([jpegHeader(1600, 800, outputLength)], { type: "image/jpeg" });
    }
  });
  return { close, decode };
}

describe("recompressJpegImages", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("remplace seulement les octets et dimensions du JPEG à la même référence", async () => {
    const { close } = mockCanvas();
    const { document, ref } = await fixture();
    await recompressJpegImages(document);
    const image = document.context.lookup(ref);
    expect(image).toBeInstanceOf(PDFRawStream);
    if (!(image instanceof PDFRawStream)) throw new Error("Image absente.");
    expect(image.getContents().byteLength).toBe(32);
    expect(image.dict.lookup(PDFName.of("Width"), PDFNumber).asNumber()).toBe(1600);
    expect(image.dict.lookup(PDFName.of("Height"), PDFNumber).asNumber()).toBe(800);
    expect(close).toHaveBeenCalledOnce();
  });

  it("conserve un JPEG lorsqu’un masque est présent", async () => {
    const { decode } = mockCanvas();
    const { document, image, ref } = await fixture();
    image.dict.set(PDFName.of("Mask"), document.context.obj([0, 255]));
    await recompressJpegImages(document);
    expect(decode).not.toHaveBeenCalled();
    expect(document.context.lookup(ref)).toBe(image);
  });

  it("conserve le JPEG quand la réécriture grossit l’image", async () => {
    const { close } = mockCanvas(256);
    const { document, image, ref } = await fixture();
    await recompressJpegImages(document);
    expect(document.context.lookup(ref)).toBe(image);
    expect(close).toHaveBeenCalledOnce();
  });
});
