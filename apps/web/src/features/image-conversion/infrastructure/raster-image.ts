import { jpgToPngTool } from "@easytools/tool-manifest";

import { imageFormats } from "../domain/image-formats";
import { readJpegDimensions } from "../domain/jpeg-dimensions";
import { readPngDimensions } from "../domain/png-dimensions";
import type { RasterFormat } from "../domain/raster-format";
import { readWebpDimensions, webpHeaderBytes } from "../domain/webp-dimensions";
import { drawOrientedImage, type ImageOrientation } from "./image-orientation";
import { drawImageWatermark, type ImageWatermark } from "./image-watermark";

const { maxPixels } = jpgToPngTool.limits;
export const maxEdge = 8192;
export const sizeError = "L’image dépasse 16 millions de pixels ou 8 192 pixels sur un côté.";

export function assertSize(width: number, height: number): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width > maxEdge || height > maxEdge || width * height > maxPixels) {
    throw new Error(sizeError);
  }
}

async function readDimensions(file: File, source: RasterFormat) {
  if (source === "webp") {
    return readWebpDimensions(new Uint8Array(await file.slice(0, webpHeaderBytes).arrayBuffer()), file.size);
  }
  if (source === "png") return readPngDimensions(new Uint8Array(await file.slice(0, 33).arrayBuffer()));
  return readJpegDimensions(new Uint8Array(await file.arrayBuffer()));
}

export async function encodeCanvasImage(
  image: CanvasImageSource,
  width: number,
  height: number,
  format: RasterFormat,
  { alpha, quality, orientation, watermark }: {
    readonly alpha: boolean;
    readonly quality?: number;
    readonly orientation?: ImageOrientation;
    readonly watermark?: ImageWatermark;
  },
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  assertSize(width, height);
  const canvas = document.createElement("canvas");
  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha });
    if (!context) throw new Error("Impossible de convertir l’image dans ce navigateur.");
    context.imageSmoothingQuality = "high";
    const target = imageFormats[format];
    if (format === "jpg") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (orientation) drawOrientedImage(context, image, orientation);
    else context.drawImage(image, 0, 0, width, height);
    if (watermark) drawImageWatermark(context, width, height, watermark);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, target.mime, quality));
    signal.throwIfAborted();
    if (blob?.type !== target.mime) throw new Error(`Impossible de créer le ${target.label}.`);
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function decodeRasterImage(file: File, source: RasterFormat, signal: AbortSignal) {
  signal.throwIfAborted();
  const { width, height } = await readDimensions(file, source);
  signal.throwIfAborted();
  assertSize(width, height);

  return createImageBitmap(file).catch(() => {
    throw new Error(`Impossible de lire ce ${imageFormats[source].label}. Il est peut-être endommagé ou incompatible.`);
  });
}
