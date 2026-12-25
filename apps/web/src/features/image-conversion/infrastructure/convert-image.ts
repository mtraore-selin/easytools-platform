import { jpgToPngTool, svgToPngTool } from "@easytools/tool-manifest";

import { imageFormats, imageTargets, type ImageFormat } from "../domain/image-formats";
import { readSvgImage } from "../domain/svg-image";
import { convertHeicInWorker } from "./convert-heic-in-worker";
import { assertSize, decodeRasterImage, encodeCanvasImage, maxEdge, sizeError } from "./raster-image";

const { maxFileBytes, maxPixels } = jpgToPngTool.limits;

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
    return await encodeCanvasImage(image, outputWidth, outputHeight, "png", { alpha: true }, signal);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function convertImage(file: File, source: ImageFormat, signal: AbortSignal, rasterTarget?: "webp" | "png") {
  signal.throwIfAborted();
  if (source === "svg") {
    if (file.size > svgToPngTool.limits.maxFileBytes) throw new Error("Le SVG dépasse la limite de 2 Mo.");
    return convertSvg(file, signal);
  }
  if (file.size > maxFileBytes) throw new Error("L’image dépasse la limite de 25 Mo.");
  if (source === "heic") return convertHeicInWorker(file, { maxEdge, maxPixels, sizeError }, signal);
  const bitmap = await decodeRasterImage(file, source, signal);
  try {
    const target = rasterTarget ?? imageTargets[source];
    return await encodeCanvasImage(bitmap, bitmap.width, bitmap.height, target, {
      alpha: target === "webp" || (target === "png" && source !== "jpg"),
      quality: target === "webp" ? .85 : target === "jpg" ? .92 : undefined,
    }, signal);
  } finally {
    bitmap.close();
  }
}
