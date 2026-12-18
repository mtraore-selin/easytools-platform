/// <reference lib="webworker" />

import { PdfLibSplitEngine } from "./PdfLibSplitEngine";
import { validateSplitFile } from "../domain/split-pdf";

type SplitRequest =
  | { readonly type: "inspect"; readonly file: File }
  | { readonly type: "split"; readonly file: File; readonly splitAfterPage: number };

const worker = self as unknown as DedicatedWorkerGlobalScope;

worker.addEventListener("message", (event: MessageEvent<SplitRequest>) => {
  if (event.data.type === "inspect") {
    void validateSplitFile(event.data.file)
      .then((validation) => worker.postMessage({ type: "inspected", validation }))
      .catch(() => worker.postMessage({ type: "error", message: "Vérification du PDF impossible." }));
    return;
  }
  if (event.data.type !== "split") return;

  void new PdfLibSplitEngine()
    .split(event.data.file, event.data.splitAfterPage, {
      onProgress: (progress) => worker.postMessage({ type: "progress", progress }),
    })
    .then(async ([firstPart, secondPart]) => {
      const [firstBuffer, secondBuffer] = await Promise.all([
        firstPart.arrayBuffer(),
        secondPart.arrayBuffer(),
      ]);
      worker.postMessage(
        { type: "complete", firstBuffer, secondBuffer },
        [firstBuffer, secondBuffer],
      );
    })
    .catch((error: unknown) => {
      worker.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : "Échec de la division",
      });
    });
});

export {};
