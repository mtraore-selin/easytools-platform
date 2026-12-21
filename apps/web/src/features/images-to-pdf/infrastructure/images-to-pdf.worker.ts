/// <reference lib="webworker" />

import { PDFDocument } from "pdf-lib";
import { assertImageSize, getImagePageLayout, getSelectionError, readRasterImage } from "../domain/images-to-pdf";
import type { ImagesToPdfResponse } from "./images-to-pdf-in-worker";

const worker = self as unknown as DedicatedWorkerGlobalScope;
const maxExportEdge = 2400;

async function addImage(document: PDFDocument, file: File) {
  const bytes = await file.arrayBuffer();
  const mime = readRasterImage(new Uint8Array(bytes));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: mime }), { imageOrientation: "from-image" }).catch(() => {
    throw new Error("Impossible d’afficher cette image. Elle est peut-être endommagée.");
  });
  const canvas = new OffscreenCanvas(1, 1);
  try {
    assertImageSize(bitmap.width, bitmap.height);
    const scale = Math.min(1, maxExportEdge / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Ce navigateur ne peut pas préparer l’image.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const encoded = await canvas.convertToBlob({ type: "image/jpeg", quality: .93 });
    if (encoded.type !== "image/jpeg") throw new Error("Ce navigateur ne peut pas encoder l’image.");
    const image = await document.embedJpg(await encoded.arrayBuffer());
    const { pageWidth, pageHeight, image: placement } = getImagePageLayout(bitmap.width, bitmap.height);
    document.addPage([pageWidth, pageHeight]).drawImage(image, placement);
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 1;
  }
}

worker.addEventListener("message", async ({ data: files }: MessageEvent<File[]>) => {
  try {
    const invalid = getSelectionError(files);
    if (invalid) throw new Error(invalid);
    const document = await PDFDocument.create();
    for (const [index, file] of files.entries()) {
      try {
        await addImage(document, file);
      } catch (reason) {
        const detail = reason instanceof Error ? reason.message : "Impossible de préparer l’image.";
        throw new Error(`« ${file.name} » : ${detail}`);
      }
      worker.postMessage({ type: "progress", completed: index + 1 } satisfies ImagesToPdfResponse);
    }
    const buffer = new Uint8Array(await document.save()).buffer;
    worker.postMessage({ type: "complete", buffer } satisfies ImagesToPdfResponse, [buffer]);
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : "Impossible de créer le PDF.";
    worker.postMessage({ type: "error", message } satisfies ImagesToPdfResponse);
  }
}, { once: true });
