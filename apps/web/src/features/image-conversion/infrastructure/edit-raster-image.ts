import { adjustImageColorsTool, enhanceImageTool, grayscaleImageTool } from "@easytools/tool-manifest";
import { imageFormats } from "../domain/image-formats";
import type { RasterEdit } from "../domain/raster-edit";
import { identifyRasterFormat, type RasterFormat } from "../domain/raster-format";
import { assertSize, decodeRasterImage } from "./raster-image";

const editTools = {
  enhance: { tool: enhanceImageTool, suffix: "amelioree" },
  colors: { tool: adjustImageColorsTool, suffix: "couleurs-ajustees" },
  grayscale: { tool: grayscaleImageTool, suffix: "noir-et-blanc" },
} as const;

export interface RasterEditRequest {
  readonly bitmap: ImageBitmap;
  readonly format: RasterFormat;
  readonly edit: RasterEdit;
}

interface Output {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

export type RasterEditResponse = ({ readonly type: "complete" } & Output)
  | { readonly type: "error"; readonly message: string };

function runWorker(request: RasterEditRequest, signal: AbortSignal): Promise<Output> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./edit-raster-image.worker.ts", import.meta.url), { type: "module" });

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
    worker.addEventListener("message", ({ data }: MessageEvent<RasterEditResponse>) => {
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

export async function editRasterImage(file: File, edit: RasterEdit, signal: AbortSignal) {
  signal.throwIfAborted();
  const { tool, suffix } = editTools[edit.kind];
  if (file.size > tool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const format = await identifyRasterFormat(file);
  const bitmap = await decodeRasterImage(file, format, signal);
  try {
    assertSize(bitmap.width, bitmap.height);
    const output = await runWorker({ bitmap, format, edit }, signal);
    const { mime, extension } = imageFormats[format];
    const basename = file.name.replace(extension, "").slice(0, 130) || "image";
    return { ...output, original: file.slice(0, file.size, mime), name: `${basename}-${suffix}.${format}` };
  } finally {
    bitmap.close();
  }
}
