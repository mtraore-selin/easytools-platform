import type { SignaturePlacement } from "../domain/sign-pdf";

export type SignWorkerRequest =
  | { readonly type: "inspect"; readonly file: File }
  | { readonly type: "sign"; readonly file: File; readonly png: ArrayBuffer; readonly placement: SignaturePlacement };

export type SignWorkerResponse =
  | { readonly type: "inspected"; readonly count: number }
  | { readonly type: "signed"; readonly buffer: ArrayBuffer }
  | { readonly type: "error"; readonly message: string };

function request(
  input: SignWorkerRequest,
  signal: AbortSignal,
): Promise<Exclude<SignWorkerResponse, { type: "error" }>> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./pdf-sign.worker.ts", import.meta.url), { type: "module" });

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
      reject(new Error("Le moteur PDF local a rencontré une erreur."));
    }

    signal.addEventListener("abort", abort, { once: true });
    worker.addEventListener("message", ({ data }: MessageEvent<SignWorkerResponse>) => {
      cleanUp();
      if (data.type === "error") reject(new Error(data.message));
      else resolve(data);
    });
    worker.addEventListener("error", fail);
    worker.addEventListener("messageerror", fail);
    try {
      worker.postMessage(input);
    } catch {
      fail();
    }
  });
}

export async function inspectSignPdfInWorker(file: File, signal: AbortSignal): Promise<number> {
  const result = await request({ type: "inspect", file }, signal);
  if (result.type !== "inspected") throw new Error("Impossible de compter les pages.");
  return result.count;
}

export async function signPdfInWorker(
  file: File,
  png: ArrayBuffer,
  placement: SignaturePlacement,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const result = await request({ type: "sign", file, png, placement }, signal);
  if (result.type !== "signed") throw new Error("Impossible de créer le PDF avec la signature.");
  return result.buffer;
}
