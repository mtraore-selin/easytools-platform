import jsQR from "jsqr";
import { qrReaderTool } from "@easytools/tool-manifest";
import { identifyRasterFormat } from "../image-conversion/domain/raster-format";
import { decodeRasterImage } from "../image-conversion/infrastructure/raster-image";

const scanEdge = 2048;

export async function readQrCode(file: File, signal: AbortSignal): Promise<string> {
  if (file.size > qrReaderTool.limits.maxFileBytes) throw new Error("Choisissez une image de 25 Mo maximum.");
  const format = await identifyRasterFormat(file);
  const bitmap = await decodeRasterImage(file, format, signal);
  const canvas = document.createElement("canvas");
  try {
    signal.throwIfAborted();
    const scale = Math.min(1, scanEdge / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!context) throw new Error("Impossible de lire l’image dans ce navigateur.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const decoded = jsQR(context.getImageData(0, 0, width, height).data, width, height);
    if (!decoded) throw new Error("Aucun QR code détecté. Essayez une image plus nette ou recadrée autour du code.");
    return decoded.data;
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}
