import { afterEach, describe, expect, it, vi } from "vitest";

import { convertJpgToPng } from "./convert-jpg-to-png";

function jpeg(width: number, height: number) {
  const header = Uint8Array.of(
    0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255,
    1, 1, 0x11, 0,
  );
  return new File([header], "image.jpg", { type: "image/jpeg" });
}

describe("convertJpgToPng", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("refuse un JPEG trop grand avant de le décoder", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    await expect(convertJpgToPng(jpeg(5000, 5000), new AbortController().signal))
      .rejects.toThrow("16 millions de pixels");
    expect(decode).not.toHaveBeenCalled();
  });

  it("encode les dimensions décodées puis libère le bitmap et le canevas", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 60, height: 100, close }));
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    const png = new Blob([], { type: "image/png" });
    const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => callback(png));
    await expect(convertJpgToPng(jpeg(100, 60), new AbortController().signal)).resolves.toEqual({
      blob: png, width: 60, height: 100,
    });
    expect(drawImage).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(encode.mock.contexts[0]).toMatchObject({ width: 0, height: 0 });
  });
});
