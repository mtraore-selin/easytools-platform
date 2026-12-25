import { assembleImagesTool } from "@easytools/tool-manifest";
import { identifyRasterFormat } from "../domain/raster-format";
import { decodeRasterImage, maxEdge } from "./raster-image";

export type CollageDirection = "horizontal" | "vertical";

interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export async function decodeCollageImage(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > assembleImagesTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  return decodeRasterImage(file, await identifyRasterFormat(file), signal);
}

export function getCollageLayout(first: Dimensions, second: Dimensions, direction: CollageDirection) {
  const horizontal = direction === "horizontal";
  const width = horizontal ? first.width + second.width : Math.max(first.width, second.width);
  const height = horizontal ? Math.max(first.height, second.height) : first.height + second.height;
  const scale = Math.min(1, maxEdge / width, maxEdge / height, Math.sqrt(assembleImagesTool.limits.maxPixels / (width * height)));

  return { width, height, outputWidth: Math.max(1, Math.floor(width * scale)), outputHeight: Math.max(1, Math.floor(height * scale)), horizontal };
}

export function paintCollage(context: CanvasRenderingContext2D, images: readonly [ImageBitmap, ImageBitmap], layout: ReturnType<typeof getCollageLayout>) {
  const [first, second] = images;
  const { width, height, horizontal } = layout;
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.save();
  context.imageSmoothingQuality = "high";
  context.scale(context.canvas.width / width, context.canvas.height / height);
  if (horizontal) {
    context.drawImage(first, 0, Math.floor((height - first.height) / 2));
    context.drawImage(second, first.width, Math.floor((height - second.height) / 2));
  } else {
    context.drawImage(first, Math.floor((width - first.width) / 2), 0);
    context.drawImage(second, Math.floor((width - second.width) / 2), first.height);
  }
  context.restore();
}

export async function encodeCollage(images: readonly [ImageBitmap, ImageBitmap], layout: ReturnType<typeof getCollageLayout>, signal: AbortSignal) {
  signal.throwIfAborted();
  const canvas = document.createElement("canvas");
  canvas.width = layout.outputWidth;
  canvas.height = layout.outputHeight;
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Impossible de préparer le montage dans ce navigateur.");
    paintCollage(context, images, layout);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    signal.throwIfAborted();
    if (!blob) throw new Error("Impossible de créer le PNG.");
    return blob;
  } finally {
    canvas.width = canvas.height = 0;
  }
}
