import type { PageNumberOptions } from "../../number-pdf/domain/number-pdf";
import type { WatermarkOptions } from "../domain/watermark-pdf";

export type WatermarkWorkerRequest =
  | { readonly type: "inspect"; readonly file: File; readonly numbering?: boolean }
  | { readonly type: "inspect-redaction"; readonly file: File }
  | { readonly type: "number"; readonly file: File; readonly options: PageNumberOptions }
  | { readonly type: "watermark"; readonly file: File; readonly png: ArrayBuffer; readonly options: WatermarkOptions };

export type WatermarkWorkerResponse =
  | { readonly type: "inspected"; readonly count: number }
  | { readonly type: "watermarked"; readonly buffer: ArrayBuffer }
  | { readonly type: "numbered"; readonly buffer: ArrayBuffer }
  | { readonly type: "error"; readonly message: string };

function request(
  input: WatermarkWorkerRequest,
  signal: AbortSignal,
): Promise<Exclude<WatermarkWorkerResponse, { type: "error" }>> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL("./pdf-watermark.worker.ts", import.meta.url), { type: "module" });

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
    worker.addEventListener("message", ({ data }: MessageEvent<WatermarkWorkerResponse>) => {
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

export async function inspectWatermarkPdfInWorker(file: File, signal: AbortSignal): Promise<number> {
  const result = await request({ type: "inspect", file }, signal);
  if (result.type !== "inspected") throw new Error("Impossible de compter les pages.");
  return result.count;
}

export async function watermarkPdfInWorker(
  file: File,
  png: ArrayBuffer,
  options: WatermarkOptions,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const result = await request({ type: "watermark", file, png, options }, signal);
  if (result.type !== "watermarked") throw new Error("Impossible de créer le PDF avec le filigrane.");
  return result.buffer;
}

export async function inspectNumberPdfInWorker(file: File, signal: AbortSignal): Promise<number> {
  const result = await request({ type: "inspect", file, numbering: true }, signal);
  if (result.type !== "inspected") throw new Error("Impossible de compter les pages.");
  return result.count;
}

export async function inspectRedactionPdfInWorker(file: File, signal: AbortSignal): Promise<number> {
  const result = await request({ type: "inspect-redaction", file }, signal);
  if (result.type !== "inspected") throw new Error("Impossible de compter les pages.");
  return result.count;
}

export async function numberPdfInWorker(file: File, options: PageNumberOptions, signal: AbortSignal): Promise<ArrayBuffer> {
  const result = await request({ type: "number", file, options }, signal);
  if (result.type !== "numbered") throw new Error("Impossible de créer le PDF numéroté.");
  return result.buffer;
}
