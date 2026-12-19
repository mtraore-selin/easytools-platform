/// <reference lib="webworker" />

import { inspectSignPdf, signPdf } from "../domain/sign-pdf";
import type { SignWorkerRequest, SignWorkerResponse } from "./WorkerPdfSignEngine";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<SignWorkerRequest>) => {
  try {
    if (data.type === "inspect") {
      const count = await inspectSignPdf(data.file);
      worker.postMessage({ type: "inspected", count } satisfies SignWorkerResponse);
    } else {
      const buffer = await signPdf(data.file, data.png, data.placement);
      worker.postMessage({ type: "signed", buffer } satisfies SignWorkerResponse, [buffer]);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Impossible de préparer le PDF.";
    worker.postMessage({ type: "error", message } satisfies SignWorkerResponse);
  }
});
