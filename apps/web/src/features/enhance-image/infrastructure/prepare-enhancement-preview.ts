import { enhanceImageTool } from "@easytools/tool-manifest";
import { identifyRasterFormat } from "../../image-conversion/domain/raster-format";
import { decodeRasterImage } from "../../image-conversion/infrastructure/raster-image";

const previewEdge = 720;

export async function prepareEnhancementPreview(file: File, signal: AbortSignal): Promise<ImageData> {
  signal.throwIfAborted();
  if (file.size > enhanceImageTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const format = await identifyRasterFormat(file);
  const bitmap = await decodeRasterImage(file, format, signal);
  try {
    signal.throwIfAborted();
    const scale = Math.min(1, previewEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible d’afficher l’aperçu dans ce navigateur.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
}
