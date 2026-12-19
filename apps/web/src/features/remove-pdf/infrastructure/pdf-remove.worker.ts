/// <reference lib="webworker" />

import { extractPdfPages, inspectPdf, removePdfPages, reorderPdfPages, rotatePdfPages } from "../domain/remove-pdf";
import type { RemoveWorkerRequest, RemoveWorkerResponse } from "./WorkerPdfRemoveEngine";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<RemoveWorkerRequest>) => {
  try {
    if (data.type === "inspect") {
      const pageCount = await inspectPdf(data.file, data.mode);
      worker.postMessage({ type: "inspected", pageCount } satisfies RemoveWorkerResponse);
    } else if (data.type === "extract") {
      const buffer = await extractPdfPages(data.file, data.pages);
      worker.postMessage({ type: "extracted", buffer } satisfies RemoveWorkerResponse, [buffer]);
    } else if (data.type === "reorder") {
      const buffer = await reorderPdfPages(data.file, data.pages);
      worker.postMessage({ type: "reordered", buffer } satisfies RemoveWorkerResponse, [buffer]);
    } else if (data.type === "rotate") {
      const buffer = await rotatePdfPages(data.file, data.rotations);
      worker.postMessage({ type: "rotated", buffer } satisfies RemoveWorkerResponse, [buffer]);
    } else {
      const buffer = await removePdfPages(data.file, data.pages);
      worker.postMessage({ type: "removed", buffer } satisfies RemoveWorkerResponse, [buffer]);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "L’opération PDF a échoué.";
    worker.postMessage({ type: "error", message } satisfies RemoveWorkerResponse);
  }
});
