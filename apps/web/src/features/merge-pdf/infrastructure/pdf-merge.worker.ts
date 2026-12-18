/// <reference lib="webworker" />

import { PdfLibMergeEngine } from "./PdfLibMergeEngine";

interface MergeRequest {
  readonly type: "merge";
  readonly files: File[];
}

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", (event: MessageEvent<MergeRequest>) => {
  if (event.data.type !== "merge") return;

  void new PdfLibMergeEngine()
    .merge(event.data.files, {
      onProgress: (progress) => worker.postMessage({ type: "progress", progress }),
    })
    .then(async (result) => {
      const buffer = await result.arrayBuffer();
      worker.postMessage({ type: "complete", buffer }, [buffer]);
    })
    .catch((error: unknown) => {
      worker.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : "Échec de la fusion",
      });
    });
});

export {};
