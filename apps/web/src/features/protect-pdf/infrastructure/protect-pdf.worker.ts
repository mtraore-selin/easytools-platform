/// <reference lib="webworker" />

import { configure, encrypt, inspect } from "@arshad-shah/qpdf-wasm";

import { openPdfForPageMarks } from "../../pdf-shared/open-pdf-for-page-marks";
import { getPasswordError } from "../domain/password";
import type { ProtectPdfRequest, ProtectPdfResponse } from "./protect-pdf-in-worker";

const worker = self as unknown as DedicatedWorkerGlobalScope;

const wasmPath = new URL("@arshad-shah/qpdf-wasm/qpdf.wasm", import.meta.url).pathname;
configure({ wasmUrl: new URL(wasmPath, worker.location.origin) });

worker.addEventListener("message", async ({ data }: MessageEvent<ProtectPdfRequest>) => {
  try {
    const invalid = getPasswordError(data.password);
    if (invalid) throw new Error(invalid);
    await openPdfForPageMarks(data.file, "la protection par mot de passe", { supportsPdf2: true });
    const bytes = new Uint8Array(await data.file.arrayBuffer());
    try {
      const ownerPassword = Array.from(crypto.getRandomValues(new Uint8Array(32)),
        (byte) => byte.toString(16).padStart(2, "0")).join("");
      const result = await encrypt(bytes, { userPassword: data.password, ownerPassword });
      if (result.warnings.length) throw new Error("qpdf a signalé un avertissement.");
      const protection = await inspect(result.bytes);
      if (!protection.encrypted || !protection.needsPassword) throw new Error("Protection non confirmée.");
      const buffer = new Uint8Array(result.bytes).buffer;
      worker.postMessage({ type: "complete", buffer } satisfies ProtectPdfResponse, [buffer]);
    } catch {
      worker.postMessage({ type: "error", message: "La protection du PDF n’a pas pu être confirmée." } satisfies ProtectPdfResponse);
    } finally {
      bytes.fill(0);
    }
  } catch (reason) {
    worker.postMessage({
      type: "error",
      message: reason instanceof Error ? reason.message : "Impossible de préparer ce PDF.",
    } satisfies ProtectPdfResponse);
  }
}, { once: true });
