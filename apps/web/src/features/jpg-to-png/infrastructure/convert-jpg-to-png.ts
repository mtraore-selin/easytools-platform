import { jpgToPngTool } from "@easytools/tool-manifest";

import { readJpegDimensions } from "../domain/jpeg-dimensions";

const { maxFileBytes, maxPixels } = jpgToPngTool.limits;
const maxEdge = 8192;

function assertSize(width: number, height: number): void {
  if (width > maxEdge || height > maxEdge || width * height > maxPixels) {
    throw new Error("L’image dépasse 16 millions de pixels ou 8 192 pixels sur un côté.");
  }
}

export async function convertJpgToPng(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const { width, height } = readJpegDimensions(new Uint8Array(await file.arrayBuffer()));
  signal.throwIfAborted();
  assertSize(width, height);

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Impossible de lire ce JPG. Il est peut-être endommagé ou incompatible.");
  });
  const canvas = document.createElement("canvas");
  try {
    signal.throwIfAborted();
    assertSize(bitmap.width, bitmap.height);
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Impossible de convertir l’image dans ce navigateur.");
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    signal.throwIfAborted();
    if (blob?.type !== "image/png") throw new Error("Impossible de créer le PNG.");
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
