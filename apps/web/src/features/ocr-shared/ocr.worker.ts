/// <reference lib="webworker" />

import { createWorker, OEM, type Worker as RecognitionWorker } from "tesseract.js";

import type { OcrRequest, OcrResponse } from "./ocr-client";

const worker = self as unknown as DedicatedWorkerGlobalScope;
const assets = new URL("/ocr/v7/", worker.location.origin);
let engine: Promise<RecognitionWorker> | undefined;
let rejectEngine: (error: Error) => void;
const engineFailure = new Promise<never>((_, reject) => { rejectEngine = reject; });

worker.addEventListener("message", async ({ data }: MessageEvent<OcrRequest>) => {
  try {
    engine ??= createWorker(data.language, OEM.LSTM_ONLY, {
      workerPath: new URL("worker.min.js", assets).href,
      corePath: assets.href,
      langPath: assets.href,
      workerBlobURL: false,
      cacheMethod: "none",
      errorHandler: () => rejectEngine(new Error("La reconnaissance a échoué.")),
    });
    const recognizer = await Promise.race([engine, engineFailure]);
    const pdf = data.output === "pdf";
    const { data: result } = await Promise.race([
      recognizer.recognize(data.image, { pdfTextOnly: pdf }, { pdf, text: true }),
      engineFailure,
    ]);
    const text = result.text.trim();
    const layer = pdf && text && result.pdf ? new Uint8Array(result.pdf).buffer : null;
    worker.postMessage({ type: "complete", text, layer } satisfies OcrResponse, layer ? [layer] : []);
  } catch {
    worker.postMessage({ type: "error" } satisfies OcrResponse);
  }
});
