import { compressImageTool } from "@easytools/tool-manifest";
import { imageFormats } from "../../image-conversion/domain/image-formats";
import { identifyRasterFormat } from "../../image-conversion/domain/raster-format";
import { decodeRasterImage, encodeCanvasImage } from "../../image-conversion/infrastructure/raster-image";

const quality = { standard: .82, strong: .55 };
export type ImageCompressionMode = keyof typeof quality;

export async function compressImage(file: File, mode: ImageCompressionMode, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > compressImageTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const source = await identifyRasterFormat(file);
  const format = source === "jpg" ? "jpg" : "webp";
  const bitmap = await decodeRasterImage(file, source, signal);
  try {
    const result = await encodeCanvasImage(bitmap, bitmap.width, bitmap.height, format, {
      alpha: format === "webp",
      quality: quality[mode],
    }, signal);
    if (result.blob.size >= file.size) return null;
    const basename = file.name.replace(imageFormats[source].extension, "").slice(0, 130) || "image";
    return { ...result, name: `${basename}-compresse.${format}`, label: imageFormats[format].label };
  } finally {
    bitmap.close();
  }
}
