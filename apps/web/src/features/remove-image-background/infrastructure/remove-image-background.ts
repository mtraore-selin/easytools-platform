import { removeImageBackgroundTool } from "@easytools/tool-manifest";
import { imageFormats } from "../../image-conversion/domain/image-formats";
import { identifyRasterFormat } from "../../image-conversion/domain/raster-format";
import { assertSize, decodeRasterImage } from "../../image-conversion/infrastructure/raster-image";

interface Output {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

type WorkerMessage = ({ readonly type: "complete" } & Output)
  | { readonly type: "processing" }
  | { readonly type: "error"; readonly message: string };

function runWorker(bitmap: ImageBitmap, signal: AbortSignal, onProcessing: () => void): Promise<Output> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker("/background-removal/remove.worker.mjs", { type: "module" });
    const timeout = setTimeout(() => {
      cleanUp();
      reject(new Error("Le détourage prend trop de temps. Essayez une image plus petite."));
    }, 60_000);

    function cleanUp() {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      worker.terminate();
    }

    function cancel() {
      cleanUp();
      reject(signal.reason);
    }

    function fail() {
      cleanUp();
      reject(new Error("Le moteur de détourage n’a pas pu démarrer dans ce navigateur."));
    }

    signal.addEventListener("abort", cancel, { once: true });
    worker.addEventListener("message", ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "processing") {
        onProcessing();
        return;
      }
      cleanUp();
      if (data.type === "complete") resolve(data);
      else reject(new Error(data.message));
    });
    worker.addEventListener("error", fail, { once: true });
    worker.addEventListener("messageerror", fail, { once: true });
    try {
      worker.postMessage(bitmap, [bitmap]);
    } catch {
      fail();
    }
  });
}

export async function removeImageBackground(file: File, signal: AbortSignal, onProcessing: () => void) {
  signal.throwIfAborted();
  if (file.size > removeImageBackgroundTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const format = await identifyRasterFormat(file);
  const bitmap = await decodeRasterImage(file, format, signal);
  try {
    assertSize(bitmap.width, bitmap.height);
    const { blob, width, height } = await runWorker(bitmap, signal, onProcessing);
    const basename = file.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";
    return { blob, width, height, name: `${basename}-sans-fond.png` };
  } finally {
    bitmap.close();
  }
}
