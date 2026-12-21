import { resizeImageTool } from "@easytools/tool-manifest";
import { imageFormats } from "../../image-conversion/domain/image-formats";
import { identifyRasterFormat, type RasterFormat } from "../../image-conversion/domain/raster-format";
import { assertSize, decodeRasterImage, encodeCanvasImage } from "../../image-conversion/infrastructure/raster-image";
import type { ImageDimensions } from "../domain/resize-dimensions";

export interface ResizeImageSource extends ImageDimensions {
  readonly file: File;
  readonly format: RasterFormat;
}

export async function inspectResizeImage(file: File, signal: AbortSignal): Promise<ResizeImageSource> {
  signal.throwIfAborted();
  if (file.size > resizeImageTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  const format = await identifyRasterFormat(file);
  const bitmap = await decodeRasterImage(file, format, signal);
  try {
    signal.throwIfAborted();
    assertSize(bitmap.width, bitmap.height);
    return { file, format, width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

export async function resizeImage(source: ResizeImageSource, { width, height }: ImageDimensions, signal: AbortSignal) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new Error("Saisissez des dimensions entières et positives.");
  }
  assertSize(width, height);
  const { file, format } = source;
  const bitmap = await decodeRasterImage(file, format, signal);
  try {
    const result = await encodeCanvasImage(bitmap, width, height, format, { alpha: format !== "jpg", quality: .92 }, signal);
    const basename = file.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";
    return { ...result, name: `${basename}-${width}x${height}.${format}` };
  } finally {
    bitmap.close();
  }
}
