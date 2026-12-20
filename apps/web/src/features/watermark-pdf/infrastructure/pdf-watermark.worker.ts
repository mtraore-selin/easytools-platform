/// <reference lib="webworker" />

import { applyPageNumbers } from "../../number-pdf/domain/number-pdf";
import { openPdfForPageMarks } from "../../pdf-shared/open-pdf-for-page-marks";
import { applyWatermark, inspectWatermarkPdf } from "../domain/watermark-pdf";
import type { WatermarkWorkerRequest, WatermarkWorkerResponse } from "./WorkerPdfWatermarkEngine";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<WatermarkWorkerRequest>) => {
  try {
    if (data.type === "inspect" || data.type === "inspect-redaction") {
      const count = data.type === "inspect-redaction"
        ? (await openPdfForPageMarks(data.file, "le caviardage")).getPageCount()
        : data.numbering
        ? (await openPdfForPageMarks(data.file, "la numérotation des pages")).getPageCount()
        : await inspectWatermarkPdf(data.file);
      worker.postMessage({ type: "inspected", count } satisfies WatermarkWorkerResponse);
    } else if (data.type === "number") {
      const buffer = await applyPageNumbers(data.file, data.options);
      worker.postMessage({ type: "numbered", buffer } satisfies WatermarkWorkerResponse, [buffer]);
    } else {
      const buffer = await applyWatermark(data.file, data.png, data.options);
      worker.postMessage({ type: "watermarked", buffer } satisfies WatermarkWorkerResponse, [buffer]);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de préparer le PDF.";
    worker.postMessage({ type: "error", message } satisfies WatermarkWorkerResponse);
  }
});
