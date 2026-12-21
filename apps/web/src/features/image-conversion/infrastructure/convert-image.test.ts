import { afterEach, describe, expect, it, vi } from "vitest";

import { convertImage } from "./convert-image";

function jpeg(width: number, height: number) {
  const header = Uint8Array.of(
    0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255,
    1, 1, 0x11, 0,
  );
  return new File([header], "image.jpg", { type: "image/jpeg" });
}

describe("convertImage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("refuse un JPEG trop grand avant de le décoder", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    await expect(convertImage(jpeg(5000, 5000), "jpg", new AbortController().signal))
      .rejects.toThrow("16 millions de pixels");
    expect(decode).not.toHaveBeenCalled();
  });

  it("arrête le worker HEIC quand la conversion est annulée", async () => {
    const terminate = vi.fn();
    const postMessage = vi.fn();
    class TestWorker extends EventTarget {
      terminate = terminate;
      postMessage = postMessage;
    }
    vi.stubGlobal("Worker", TestWorker);
    const file = new File([], "photo.heic", { type: "image/heic" });
    const controller = new AbortController();
    const conversion = convertImage(file, "heic", controller.signal);
    expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({
      file, maxPixels: 16_000_000, maxEdge: 8192,
    }));
    controller.abort();
    await expect(conversion).rejects.toMatchObject({ name: "AbortError" });
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("encode les dimensions décodées puis libère le bitmap et le canevas", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 60, height: 100, close }));
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    const png = new Blob([], { type: "image/png" });
    const encode = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => callback(png));
    await expect(convertImage(jpeg(100, 60), "jpg", new AbortController().signal)).resolves.toEqual({
      blob: png, width: 60, height: 100,
    });
    expect(drawImage).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledOnce();
    expect(encode.mock.contexts[0]).toMatchObject({ width: 0, height: 0 });
  });
});
