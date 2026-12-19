/// <reference lib="webworker" />

import { applyWatermark, inspectWatermarkPdf } from "../domain/watermark-pdf";
import type { WatermarkWorkerRequest, WatermarkWorkerResponse } from "./WorkerPdfWatermarkEngine";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<WatermarkWorkerRequest>) => {
  try {
    if (data.type === "inspect") {
      const count = await inspectWatermarkPdf(data.file);
      worker.postMessage({ type: "inspected", count } satisfies WatermarkWorkerResponse);
    } else {
      const buffer = await applyWatermark(data.file, data.png, data.options);
      worker.postMessage({ type: "watermarked", buffer } satisfies WatermarkWorkerResponse, [buffer]);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de préparer le PDF.";
    worker.postMessage({ type: "error", message } satisfies WatermarkWorkerResponse);
  }
});
