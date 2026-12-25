export type OcrLanguage = "fra" | "eng";
type OcrOutput = "text" | "pdf";

export interface OcrRequest {
  readonly image: Blob;
  readonly language: OcrLanguage;
  readonly output: OcrOutput;
}

interface OcrResult {
  readonly text: string;
  readonly layer: ArrayBuffer | null;
}

export type OcrResponse =
  | ({ readonly type: "complete" } & OcrResult)
  | { readonly type: "error" };

export function createOcrClient(language: OcrLanguage, output: OcrOutput) {
  const worker = new Worker(new URL("./ocr.worker.ts", import.meta.url), { type: "module" });
  return {
    recognize(image: Blob, signal: AbortSignal) {
      return new Promise<OcrResult>((resolve, reject) => {
        signal.throwIfAborted();

        function cleanUp() {
          signal.removeEventListener("abort", abort);
          worker.removeEventListener("message", complete);
          worker.removeEventListener("error", fail);
          worker.removeEventListener("messageerror", fail);
        }

        function abort() {
          cleanUp();
          reject(signal.reason);
        }

        function fail() {
          cleanUp();
          reject(new Error("Le moteur de reconnaissance local a rencontré une erreur."));
        }

        function complete({ data }: MessageEvent<OcrResponse>) {
          if (data.type === "error") {
            fail();
            return;
          }
          cleanUp();
          resolve({ text: data.text, layer: data.layer });
        }

        signal.addEventListener("abort", abort, { once: true });
        worker.addEventListener("message", complete, { once: true });
        worker.addEventListener("error", fail, { once: true });
        worker.addEventListener("messageerror", fail, { once: true });
        try {
          worker.postMessage({ image, language, output } satisfies OcrRequest);
        } catch {
          fail();
        }
      });
    },
    close: () => worker.terminate(),
  };
}
