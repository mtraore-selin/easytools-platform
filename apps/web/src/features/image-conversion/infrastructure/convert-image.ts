import { jpgToPngTool, svgToPngTool } from "@easytools/tool-manifest";

import { imageFormats, imageTargets, type ImageFormat } from "../domain/image-formats";
import { readJpegDimensions } from "../domain/jpeg-dimensions";
import { readPngDimensions } from "../domain/png-dimensions";
import { readSvgImage } from "../domain/svg-image";
import { readWebpDimensions, webpHeaderBytes } from "../domain/webp-dimensions";
import { convertHeicInWorker } from "./convert-heic-in-worker";

const { maxFileBytes, maxPixels } = jpgToPngTool.limits;
const maxEdge = 8192;
const sizeError = "L’image dépasse 16 millions de pixels ou 8 192 pixels sur un côté.";

function assertSize(width: number, height: number): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width > maxEdge || height > maxEdge || width * height > maxPixels) {
    throw new Error(sizeError);
  }
}

async function readDimensions(file: File, source: Exclude<ImageFormat, "heic" | "svg">) {
  if (source === "webp") {
    return readWebpDimensions(new Uint8Array(await file.slice(0, webpHeaderBytes).arrayBuffer()), file.size);
  }
  if (source === "png") return readPngDimensions(new Uint8Array(await file.slice(0, 33).arrayBuffer()));
  return readJpegDimensions(new Uint8Array(await file.arrayBuffer()));
}

async function exportImage(image: CanvasImageSource, width: number, height: number, source: ImageFormat, signal: AbortSignal) {
  signal.throwIfAborted();
  assertSize(width, height);
  const canvas = document.createElement("canvas");
  try {
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: source === "webp" || source === "svg" });
    if (!context) throw new Error("Impossible de convertir l’image dans ce navigateur.");
    const target = imageFormats[imageTargets[source]];
    if (source === "png") {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, target.mime, source === "png" ? .92 : undefined));
    signal.throwIfAborted();
    if (blob?.type !== target.mime) throw new Error(`Impossible de créer le ${target.label}.`);
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    canvas.width = canvas.height = 0;
  }
}

async function convertSvg(file: File, signal: AbortSignal) {
  const markup = await file.text();
  signal.throwIfAborted();
  const { svg, width, height } = readSvgImage(markup);
  const outputWidth = Math.max(1, Math.round(width));
  const outputHeight = Math.max(1, Math.round(height));
  assertSize(outputWidth, outputHeight);
  for (const [name, value] of [["width", outputWidth], ["height", outputHeight]] as const) {
    svg.setAttribute(name, String(value));
    svg.style.setProperty(name, `${value}px`, "important");
  }

  // Keep the SVG in the browser's image context. Never attach its DOM to the page.
  const markupImage = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([markupImage], { type: imageFormats.svg.mime }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("Impossible d’afficher ce SVG. Il est peut-être endommagé ou incompatible.");
    });
    return await exportImage(image, outputWidth, outputHeight, "svg", signal);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function convertImage(file: File, source: ImageFormat, signal: AbortSignal) {
  signal.throwIfAborted();
  if (source === "svg") {
    if (file.size > svgToPngTool.limits.maxFileBytes) throw new Error("Le SVG dépasse la limite de 2 Mo.");
    return convertSvg(file, signal);
  }
  if (file.size > maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  if (source === "heic") return convertHeicInWorker(file, { maxEdge, maxPixels, sizeError }, signal);
  const { width, height } = await readDimensions(file, source);
  signal.throwIfAborted();
  assertSize(width, height);

  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`Impossible de lire ce ${imageFormats[source].label}. Il est peut-être endommagé ou incompatible.`);
  });
  try {
    return await exportImage(bitmap, bitmap.width, bitmap.height, source, signal);
  } finally {
    bitmap.close();
  }
}
