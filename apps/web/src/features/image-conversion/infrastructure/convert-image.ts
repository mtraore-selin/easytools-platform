import { jpgToPngTool } from "@easytools/tool-manifest";

import { imageFormats, type ImageFormat } from "../domain/image-formats";
import { readJpegDimensions } from "../domain/jpeg-dimensions";
import { readPngDimensions } from "../domain/png-dimensions";
import { convertHeicInWorker } from "./convert-heic-in-worker";

const { maxFileBytes, maxPixels } = jpgToPngTool.limits;
const maxEdge = 8192;
const sizeError = "L’image dépasse 16 millions de pixels ou 8 192 pixels sur un côté.";

function assertSize(width: number, height: number): void {
  if (width > maxEdge || height > maxEdge || width * height > maxPixels) {
    throw new Error(sizeError);
  }
}

export async function convertImage(file: File, source: ImageFormat, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  if (source === "heic") return convertHeicInWorker(file, { maxEdge, maxPixels, sizeError }, signal);
  const { width, height } = source === "png"
    ? readPngDimensions(new Uint8Array(await file.slice(0, 33).arrayBuffer()))
    : readJpegDimensions(new Uint8Array(await file.arrayBuffer()));
  signal.throwIfAborted();
  assertSize(width, height);

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`Impossible de lire ce ${imageFormats[source].label}. Il est peut-être endommagé ou incompatible.`);
  });
  const canvas = document.createElement("canvas");
  try {
    signal.throwIfAborted();
    assertSize(bitmap.width, bitmap.height);
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Impossible de convertir l’image dans ce navigateur.");
    const target = source === "png" ? imageFormats.jpg : imageFormats.png;
    if (source === "png") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, target.mime, source === "png" ? .92 : undefined));
    signal.throwIfAborted();
    if (blob?.type !== target.mime) throw new Error(`Impossible de créer le ${target.label}.`);
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
