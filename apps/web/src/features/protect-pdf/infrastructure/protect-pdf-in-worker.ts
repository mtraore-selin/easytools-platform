export interface ProtectPdfRequest {
  readonly file: File;
  readonly password: string;
}

export type ProtectPdfResponse =
  | { readonly type: "complete"; readonly buffer: ArrayBuffer }
  | { readonly type: "error"; readonly message: string };

export function protectPdfInWorker(file: File, password: string, signal: AbortSignal): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./protect-pdf.worker.ts", import.meta.url), { type: "module" });

    function cleanUp() {
      signal.removeEventListener("abort", abort);
      worker.terminate();
    }

    function abort() {
      cleanUp();
      reject(signal.reason);
    }

    function fail() {
      cleanUp();
      reject(new Error("Le moteur de protection local n’a pas pu démarrer."));
    }

    signal.addEventListener("abort", abort, { once: true });
    worker.addEventListener("message", ({ data }: MessageEvent<ProtectPdfResponse>) => {
      cleanUp();
      if (data.type === "complete") resolve(data.buffer);
      else reject(new Error(data.message));
    }, { once: true });
    worker.addEventListener("error", fail, { once: true });
    worker.addEventListener("messageerror", fail, { once: true });
    try {
      worker.postMessage({ file, password } satisfies ProtectPdfRequest);
    } catch {
      fail();
    }
  });
}
