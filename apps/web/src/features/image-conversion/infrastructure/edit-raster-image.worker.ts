/// <reference lib="webworker" />

import { enhancePixels } from "../domain/enhance-pixels";
import { grayscalePixels } from "../domain/grayscale-pixels";
import { imageFormats } from "../domain/image-formats";
import type { RasterEditRequest, RasterEditResponse } from "./edit-raster-image";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data: { bitmap, format, edit } }: MessageEvent<RasterEditRequest>) => {
  try {
    const { width, height } = bitmap;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { alpha: format !== "jpg" });
    if (!context) throw new Error("Impossible de préparer l’image dans ce navigateur.");
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, width, height);
    if (edit.kind === "grayscale") grayscalePixels(pixels.data);
    else enhancePixels(pixels.data, width, height, edit.settings);
    context.putImageData(pixels, 0, 0);
    const { mime, label } = imageFormats[format];
    const blob = await canvas.convertToBlob({ type: mime, quality: .94 });
    if (blob.type !== mime) throw new Error(`Impossible de créer le ${label} dans ce navigateur.`);
    worker.postMessage({ type: "complete", blob, width, height } satisfies RasterEditResponse);
  } catch (reason) {
    worker.postMessage({
      type: "error", message: reason instanceof Error ? reason.message : "Impossible d’appliquer la retouche.",
    } satisfies RasterEditResponse);
  } finally {
    bitmap.close();
  }
}, { once: true });
