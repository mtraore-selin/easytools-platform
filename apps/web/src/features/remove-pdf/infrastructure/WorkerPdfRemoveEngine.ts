import type { PdfPageOperation } from "../domain/remove-pdf";

export type RemoveWorkerRequest =
  | { readonly type: "inspect"; readonly file: File; readonly mode?: PdfPageOperation }
  | { readonly type: Exclude<PdfPageOperation, "rotate">; readonly file: File; readonly pages: readonly number[] }
  | { readonly type: "rotate"; readonly file: File; readonly rotations: readonly number[] };

export type RemoveWorkerResponse =
  | { readonly type: "inspected"; readonly pageCount: number }
  | { readonly type: "removed"; readonly buffer: ArrayBuffer }
  | { readonly type: "extracted"; readonly buffer: ArrayBuffer }
  | { readonly type: "reordered"; readonly buffer: ArrayBuffer }
  | { readonly type: "rotated"; readonly buffer: ArrayBuffer }
  | { readonly type: "error"; readonly message: string };

function request(
  input: RemoveWorkerRequest,
  signal: AbortSignal,
): Promise<Exclude<RemoveWorkerResponse, { type: "error" }>> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./pdf-remove.worker.ts", import.meta.url), { type: "module" });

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
    worker.addEventListener("message", ({ data }: MessageEvent<RemoveWorkerResponse>) => {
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

export async function inspectPdfInWorker(
  file: File,
  signal: AbortSignal,
  mode: PdfPageOperation = "remove",
): Promise<number> {
  const result = await request(mode === "remove" ? { type: "inspect", file } : { type: "inspect", file, mode }, signal);
  if (result.type !== "inspected") throw new Error("Impossible de compter les pages.");
  return result.pageCount;
}

export async function extractPagesInWorker(
  file: File,
  pages: readonly number[],
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const result = await request({ type: "extract", file, pages }, signal);
  if (result.type !== "extracted") throw new Error("L’extraction des pages a échoué.");
  return result.buffer;
}

export async function removePagesInWorker(
  file: File,
  pages: readonly number[],
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const result = await request({ type: "remove", file, pages }, signal);
  if (result.type !== "removed") throw new Error("La suppression des pages a échoué.");
  return result.buffer;
}

export async function reorderPagesInWorker(
  file: File,
  pages: readonly number[],
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const result = await request({ type: "reorder", file, pages }, signal);
  if (result.type !== "reordered") throw new Error("La réorganisation des pages a échoué.");
  return result.buffer;
}

export async function rotatePagesInWorker(
  file: File,
  rotations: readonly number[],
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const result = await request({ type: "rotate", file, rotations }, signal);
  if (result.type !== "rotated") throw new Error("La rotation des pages a échoué.");
  return result.buffer;
}
