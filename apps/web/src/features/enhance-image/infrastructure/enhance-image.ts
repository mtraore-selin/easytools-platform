import { enhanceImageTool } from "@easytools/tool-manifest";
import { imageFormats } from "../../image-conversion/domain/image-formats";
import { identifyRasterFormat, type RasterFormat } from "../../image-conversion/domain/raster-format";
import { assertSize, decodeRasterImage } from "../../image-conversion/infrastructure/raster-image";
import type { EnhancementSettings } from "../domain/enhance-pixels";

export interface EnhanceRequest {
  readonly bitmap: ImageBitmap;
  readonly format: RasterFormat;
  readonly settings: EnhancementSettings;
}

interface Output {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

export type EnhanceResponse = ({ readonly type: "complete" } & Output)
  | { readonly type: "error"; readonly message: string };

function runWorker(request: EnhanceRequest, signal: AbortSignal): Promise<Output> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./enhance-image.worker.ts", import.meta.url), { type: "module" });

    function cleanUp() {
      signal.removeEventListener("abort", cancel);
      worker.terminate();
    }

    function cancel() {
      cleanUp();
      reject(signal.reason);
    }

    function fail() {
      cleanUp();
      reject(new Error("Le moteur de retouche n’a pas pu démarrer dans ce navigateur."));
    }

    signal.addEventListener("abort", cancel, { once: true });
    worker.addEventListener("message", ({ data }: MessageEvent<EnhanceResponse>) => {
      cleanUp();
      if (data.type === "complete") resolve(data);
      else reject(new Error(data.message));
    }, { once: true });
    worker.addEventListener("error", fail, { once: true });
    worker.addEventListener("messageerror", fail, { once: true });
    try {
      worker.postMessage(request, [request.bitmap]);
    } catch {
      fail();
    }
  });
}

export async function enhanceImage(file: File, settings: EnhancementSettings, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > enhanceImageTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const format = await identifyRasterFormat(file);
  const bitmap = await decodeRasterImage(file, format, signal);
  try {
    assertSize(bitmap.width, bitmap.height);
    const output = await runWorker({ bitmap, format, settings }, signal);
    const { mime, extension } = imageFormats[format];
    const basename = file.name.replace(extension, "").slice(0, 130) || "image";
    return { ...output, original: file.slice(0, file.size, mime), name: `${basename}-amelioree.${format}` };
  } finally {
    bitmap.close();
  }
}
