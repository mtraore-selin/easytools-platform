/// <reference lib="webworker" />

import { compressPdf } from "../domain/compress-pdf";
import type { CompressWorkerRequest, CompressWorkerResponse } from "./WorkerPdfCompressEngine";
import { recompressJpegImages } from "./recompress-jpeg-images";

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<CompressWorkerRequest>) => {
  try {
    const buffer = await compressPdf(data.file, data.mode === "strong" ? recompressJpegImages : undefined);
    const response: CompressWorkerResponse = { type: "complete", buffer };
    worker.postMessage(response, buffer ? [buffer] : []);
  } catch (error) {
    const response: CompressWorkerResponse = {
      type: "error",
      message: error instanceof Error ? error.message : "La compression du PDF a échoué.",
    };
    worker.postMessage(response);
  }
});
