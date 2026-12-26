import type { PDFPageProxy } from "pdfjs-dist/types/src/display/api";

import { waitForPdf, withLocalExtractionPdf, type PdfJs } from "../../pdf-shared/local-extraction-pdf";
import { monochromeToRgba, rgbToRgba } from "../domain/image-pixels";

interface PdfImageData {
  readonly width: number;
  readonly height: number;
  readonly data?: Uint8Array | Uint8ClampedArray;
  readonly bitmap?: ImageBitmap;
  readonly kind?: number;
}

interface ImageRegion {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface Candidate {
  readonly image: PdfImageData | null;
  readonly region?: ImageRegion;
}

export interface ExtractedPdfImage {
  readonly page: number;
  readonly width: number;
  readonly height: number;
  readonly blob: Blob;
}

const maxImagePixels = 16_000_000;
const maxImages = 100;
const maxOutputBytes = 64 * 1024 * 1024;

function fetchImage(page: PDFPageProxy, id: string, signal: AbortSignal) {
  const objects = id.startsWith("g_") ? page.commonObjs : page.objs;
  return waitForPdf(new Promise<PdfImageData | null>((resolve, reject) => {
    objects.get(id, resolve, reject);
  }), signal);
}

async function* findImages(page: PDFPageProxy, pdfjs: PdfJs, signal: AbortSignal): AsyncGenerator<Candidate> {
  const { OPS } = pdfjs;
  const operations = await waitForPdf(page.getOperatorList({ annotationMode: pdfjs.AnnotationMode.DISABLE }), signal);
  const seen = new Set<string>();
  for (const [index, operator] of operations.fnArray.entries()) {
    signal.throwIfAborted();
    const args = operations.argsArray[index];
    if (operator === OPS.paintImageXObject || operator === OPS.paintImageXObjectRepeat) {
      const id = args[0] as string;
      if (seen.has(id)) continue;
      seen.add(id);
      yield { image: await fetchImage(page, id, signal) };
    } else if (operator === OPS.paintInlineImageXObject) {
      yield { image: args[0] as PdfImageData };
    } else if (operator === OPS.paintInlineImageXObjectGroup) {
      for (const region of args[1] as ImageRegion[]) yield { image: args[0] as PdfImageData, region };
    }
  }
}

function imageCanvas(image: PdfImageData, pdfjs: PdfJs): HTMLCanvasElement | null {
  const { width, height, bitmap, kind, data } = image;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
    || width > 8192 || height > 8192 || width * height > maxImagePixels) return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Impossible de préparer les images dans ce navigateur.");
  if (bitmap) {
    context.drawImage(bitmap, 0, 0);
    return canvas;
  }
  const pixels = width * height;
  let rgba: Uint8ClampedArray<ArrayBuffer>;
  if (kind === pdfjs.ImageKind.RGBA_32BPP && data?.length === pixels * 4) rgba = new Uint8ClampedArray(data);
  else if (kind === pdfjs.ImageKind.RGB_24BPP && data?.length === pixels * 3) rgba = rgbToRgba(data, width, height);
  else if (kind === pdfjs.ImageKind.GRAYSCALE_1BPP && data?.length === Math.ceil(width / 8) * height) {
    rgba = monochromeToRgba(data, width, height);
  } else return null;
  context.putImageData(new ImageData(rgba, width, height), 0, 0);
  return canvas;
}

async function encode(canvas: HTMLCanvasElement, region?: ImageRegion) {
  if (!region) return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  const part = document.createElement("canvas");
  part.width = region.w;
  part.height = region.h;
  part.getContext("2d")?.drawImage(canvas, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h);
  try {
    return await encode(part);
  } finally {
    part.width = part.height = 0;
  }
}

export async function extractPdfImages(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<{ images: readonly ExtractedPdfImage[]; omitted: number; limited: boolean }> {
  return withLocalExtractionPdf(file, signal, async (pdf, pdfjs, operation) => {
    const images: ExtractedPdfImage[] = [];
    let omitted = 0;
    let outputBytes = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      onPage(number, pdf.numPages);
      const page = await waitForPdf(pdf.getPage(number), operation);
      let previous: PdfImageData | null = null;
      let canvas: HTMLCanvasElement | null = null;
      try {
        for await (const { image, region } of findImages(page, pdfjs, operation)) {
          if (images.length >= maxImages) return { images, omitted, limited: true };
          if (image !== previous) {
            if (canvas) canvas.width = canvas.height = 0;
            canvas = image && imageCanvas(image, pdfjs);
            previous = image;
          }
          const blob = canvas && await waitForPdf(encode(canvas, region), operation);
          if (!blob || !canvas) {
            omitted++;
            continue;
          }
          if (outputBytes + blob.size > maxOutputBytes) return { images, omitted, limited: true };
          outputBytes += blob.size;
          images.push({ page: number, blob, width: region?.w ?? canvas.width, height: region?.h ?? canvas.height });
        }
      } finally {
        if (canvas) canvas.width = canvas.height = 0;
        page.cleanup();
      }
    }
    return { images, omitted, limited: false };
  }, { maxImageSize: maxImagePixels });
}
