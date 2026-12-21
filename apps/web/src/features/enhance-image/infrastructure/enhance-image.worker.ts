/// <reference lib="webworker" />

import { imageFormats } from "../../image-conversion/domain/image-formats";
import { enhancePixels } from "../domain/enhance-pixels";
import type { EnhanceRequest, EnhanceResponse } from "./enhance-image";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data: { bitmap, format, settings } }: MessageEvent<EnhanceRequest>) => {
  try {
    const { width, height } = bitmap;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { alpha: format !== "jpg" });
    if (!context) throw new Error("Impossible de préparer l’image dans ce navigateur.");
    context.drawImage(bitmap, 0, 0);
    const pixels = context.getImageData(0, 0, width, height);
    enhancePixels(pixels.data, width, height, settings);
    context.putImageData(pixels, 0, 0);
    const { mime, label } = imageFormats[format];
    const blob = await canvas.convertToBlob({ type: mime, quality: .94 });
    if (blob.type !== mime) throw new Error(`Impossible de créer le ${label} dans ce navigateur.`);
    worker.postMessage({ type: "complete", blob, width, height } satisfies EnhanceResponse);
  } catch (reason) {
    worker.postMessage({
      type: "error", message: reason instanceof Error ? reason.message : "Impossible d’améliorer cette image.",
    } satisfies EnhanceResponse);
  } finally {
    bitmap.close();
  }
}, { once: true });
