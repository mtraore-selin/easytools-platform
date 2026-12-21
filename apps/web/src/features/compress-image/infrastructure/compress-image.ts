import { compressImageTool } from "@easytools/tool-manifest";
import { imageFormats } from "../../image-conversion/domain/image-formats";
import { decodeRasterImage, encodeCanvasImage } from "../../image-conversion/infrastructure/raster-image";

const quality = { standard: .82, strong: .55 };
export type ImageCompressionMode = keyof typeof quality;

export const compressImageAccept = [imageFormats.jpg, imageFormats.png, imageFormats.webp]
  .map(({ accept }) => accept).join(",");

async function identifySource(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (bytes[0] === 255 && bytes[1] === 216) return "jpg";
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) return "png";
  if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70) return "webp";
  throw new Error("Choisissez une image JPG, PNG ou WebP valide.");
}

export async function compressImage(file: File, mode: ImageCompressionMode, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > compressImageTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const source = await identifySource(file);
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
