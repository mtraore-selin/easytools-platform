import { assembleImagesTool } from "@easytools/tool-manifest";
import { identifyRasterFormat } from "../domain/raster-format";
import { decodeRasterImage, maxEdge } from "./raster-image";

export type CollageDirection = "horizontal" | "vertical";

interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export interface CollagePoint {
  readonly x: number;
  readonly y: number;
}

export type CollageOffsets = readonly [CollagePoint, CollagePoint];
export const centeredCollage: CollageOffsets = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

export async function decodeCollageImage(file: File, signal: AbortSignal) {
  signal.throwIfAborted();
  if (file.size > assembleImagesTool.limits.maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  return decodeRasterImage(file, await identifyRasterFormat(file), signal);
}

export function getCollageLayout(first: Dimensions, second: Dimensions, direction: CollageDirection, offsets = centeredCollage) {
  const horizontal = direction === "horizontal";
  const presetWidth = horizontal ? first.width + second.width : Math.max(first.width, second.width);
  const presetHeight = horizontal ? Math.max(first.height, second.height) : first.height + second.height;
  const anchors: CollageOffsets = horizontal ? [
    { x: 0, y: Math.floor((presetHeight - first.height) / 2) },
    { x: first.width, y: Math.floor((presetHeight - second.height) / 2) },
  ] : [
    { x: Math.floor((presetWidth - first.width) / 2), y: 0 },
    { x: Math.floor((presetWidth - second.width) / 2), y: first.height },
  ];
  const positions = anchors.map(({ x, y }, index) => ({ x: x + offsets[index].x, y: y + offsets[index].y }));
  const [a, b] = positions;
  const origin = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) };
  const width = Math.max(a.x + first.width, b.x + second.width) - origin.x;
  const height = Math.max(a.y + first.height, b.y + second.height) - origin.y;
  const scale = Math.min(1, maxEdge / width, maxEdge / height, Math.sqrt(assembleImagesTool.limits.maxPixels / (width * height)));

  return {
    width, height, anchors, positions, origin, presetWidth, presetHeight,
    outputWidth: Math.max(1, Math.floor(width * scale)), outputHeight: Math.max(1, Math.floor(height * scale)),
  };
}

export function paintCollage(context: CanvasRenderingContext2D, images: readonly [ImageBitmap, ImageBitmap], layout: ReturnType<typeof getCollageLayout>) {
  const { width, height, origin, positions } = layout;
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.save();
  context.imageSmoothingQuality = "high";
  context.scale(context.canvas.width / width, context.canvas.height / height);
  images.forEach((image, index) => {
    const position = positions[index];
    context.drawImage(image, position.x - origin.x, position.y - origin.y);
  });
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
