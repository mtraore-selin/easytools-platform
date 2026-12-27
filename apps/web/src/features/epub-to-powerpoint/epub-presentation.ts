import PptxGenJS from "pptxgenjs";
import type { preparePrintableEpub } from "../epub-to-pdf/printable-epub";
import { encodeCanvasImage } from "../image-conversion/infrastructure/raster-image";

type Book = Awaited<ReturnType<typeof preparePrintableEpub>>;

export type EpubSlide =
  | { kind: "cover"; title: string; author: string }
  | { kind: "text"; title: string; text: string }
  | { kind: "image"; title: string; image: HTMLImageElement };

const slideWidth = 40 / 3;
const side = .85;
const width = slideWidth - 2 * side;
const maxSlides = 500;
const maxImageBytes = 32 * 1024 * 1024;
const linesPerSlide = 12;
const fontFace = "Arial";
const color = { background: "F2F5FB", cover: "15223A", text: "15223A", accent: "254EB0", light: "D7E4FF" };

const blocks = new Set(["article", "aside", "blockquote", "caption", "dd", "div", "dl", "dt", "figure",
  "figcaption", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "li", "ol", "p", "pre", "section", "table", "tr", "ul"]);

function* chapterContent(node: Node, title: Node | undefined): Generator<string | HTMLImageElement> {
  if (node === title) return;
  if (node.nodeType === Node.TEXT_NODE) {
    yield node.textContent?.replace(/[\t\r\n ]+/g, " ") ?? "";
    return;
  }
  if (!(node instanceof HTMLElement)) return;
  if (node instanceof HTMLImageElement) {
    yield node;
    return;
  }
  if (node.localName === "br") {
    yield "\n";
    return;
  }
  const block = blocks.has(node.localName);
  if (block) yield "\n";
  if (node.localName === "li") yield "• ";
  if (node.matches("td + td, td + th, th + td, th + th")) yield "  |  ";
  if (node.localName === "pre") yield node.textContent ?? "";
  else for (const child of node.childNodes) yield* chapterContent(child, title);
  if (block) yield "\n";
}

function* wrap(text: string, context: CanvasRenderingContext2D, fontSize: number, bold = false): Generator<string> {
  context.font = `${bold ? "bold " : ""}${fontSize}pt ${fontFace}`;
  const maxWidth = width * 96 * .94;
  const fits = (value: string) => context.measureText(value).width <= maxWidth;
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  let line = "";
  for (const [word] of text.matchAll(/\S+/gu)) {
    const next = line ? `${line} ${word}` : word;
    if (fits(next)) {
      line = next;
      continue;
    }
    if (line) yield line;
    if (fits(word)) {
      line = word;
      continue;
    }
    line = "";
    for (const { segment } of graphemes.segment(word)) {
      if (line && !fits(line + segment)) {
        yield line;
        line = "";
      }
      line += segment;
    }
  }
  if (line) yield line;
}

function heading(text: string, context: CanvasRenderingContext2D, size: number, maxLines: number) {
  const lines: string[] = [];
  for (const line of wrap(text, context, size, true)) {
    if (lines.length === maxLines) {
      lines[maxLines - 1] = lines[maxLines - 1].trimEnd() + "…";
      break;
    }
    lines.push(line);
  }
  return lines.join("\n");
}

function layoutBook(book: Book, signal: AbortSignal): EpubSlide[] {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("Impossible de préparer les diapositives dans ce navigateur.");
  const slides: EpubSlide[] = [{
    kind: "cover", title: heading(book.title, context, 42, 4), author: heading(book.author ?? "", context, 20, 2),
  }];
  function add(slide: EpubSlide) {
    if (slides.length >= maxSlides) throw new Error(`La présentation dépasserait ${maxSlides} diapositives.`);
    slides.push(slide);
  }

  for (const [index, chapter] of Array.from(book.content.children).entries()) {
    signal.throwIfAborted();
    const first = Array.from(chapter.childNodes).find((node) => node instanceof Element || node.textContent?.trim());
    const firstHeading = first instanceof HTMLElement && first.matches("h1, h2, h3, h4, h5, h6") && !first.querySelector("img") ? first : undefined;
    const label = firstHeading?.textContent?.trim();
    const title = heading(label || `Chapitre ${index + 1}`, context, 30, 2);
    let lines: string[] = [];
    let paragraph = "";
    const start = slides.length;
    const flush = () => {
      if (lines.length) add({ kind: "text", title, text: lines.join("\n") });
      lines = [];
    };
    const finishParagraph = () => {
      for (const line of wrap(paragraph, context, 22)) {
        if (lines.length === linesPerSlide) flush();
        lines.push(line);
      }
      paragraph = "";
    };
    // A long heading remains in the editable body as well as being abbreviated above it.
    const usedHeading = label && !title.endsWith("…") ? firstHeading : undefined;
    for (const part of chapterContent(chapter, usedHeading)) {
      if (typeof part !== "string") {
        finishParagraph();
        flush();
        add({ kind: "image", title, image: part });
        continue;
      }
      const paragraphs = part.split("\n");
      paragraph += paragraphs[0];
      for (const next of paragraphs.slice(1)) {
        finishParagraph();
        paragraph = next;
      }
    }
    finishParagraph();
    flush();
    if (slides.length === start && label) add({ kind: "text", title, text: "" });
  }
  return slides;
}

function asDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)), { once: true });
    reader.addEventListener("error", () => reject(new Error("Impossible d’intégrer une illustration.")), { once: true });
    reader.readAsDataURL(blob);
  });
}

export async function createEpubPresentation(book: Book, signal: AbortSignal) {
  const slides = layoutBook(book, signal);
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = book.title;
  pptx.author = book.author ?? "";
  const illustrations = new Map<string, { data: string; size: number }>();
  let totalImageBytes = 0;
  for (const [index, model] of slides.entries()) {
    signal.throwIfAborted();
    const slide = pptx.addSlide();
    const cover = model.kind === "cover";
    const textFrame = { x: side, w: width, fontFace, margin: 0, wrap: false, valign: "top" } as const;
    slide.background = { color: cover ? color.cover : color.background };
    slide.addText(model.title, {
      ...textFrame, y: cover ? 1.65 : .55, h: cover ? 3.1 : 1.1, fontSize: cover ? 42 : 30,
      lineSpacing: cover ? 50 : 34, bold: true, color: cover ? "FFFFFF" : color.text,
    });
    if (cover) {
      if (model.author) slide.addText(model.author, {
        ...textFrame, y: 5.2, h: .8, fontSize: 20, lineSpacing: 24, color: color.light,
      });
      continue;
    }
    if (model.kind === "text" && model.text) slide.addText(model.text, {
      ...textFrame, y: 1.85, h: 5, fontSize: 22, lineSpacing: 30, color: color.text,
    });
    if (model.kind === "image") {
      const { image } = model;
      let asset = illustrations.get(image.src);
      if (!asset) {
        const original = book.imageAssets.get(image.src);
        if (!original) throw new Error("Impossible d’intégrer une illustration.");
        const blob = original.type === "image/webp"
          ? (await encodeCanvasImage(image, image.naturalWidth, image.naturalHeight, "png", { alpha: true }, signal)).blob
          : original;
        if (totalImageBytes + blob.size > maxImageBytes) throw new Error("Les illustrations dépassent 32 Mo pour cette présentation.");
        asset = { data: await asDataUrl(blob), size: blob.size };
        illustrations.set(image.src, asset);
      }
      totalImageBytes += asset.size;
      if (totalImageBytes > maxImageBytes) throw new Error("Les illustrations dépassent 32 Mo pour cette présentation.");
      const scale = Math.min(width / image.naturalWidth, 4.9 / image.naturalHeight);
      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;
      slide.addImage({ data: asset.data, x: (slideWidth - w) / 2, y: 1.85 + (4.9 - h) / 2, w, h, altText: image.alt || "Illustration" });
    }
    slide.addText(String(index + 1), { ...textFrame, y: 7, h: .25, align: "right", fontSize: 12, color: color.accent });
  }
  const result = await pptx.write({ outputType: "blob", compression: true });
  signal.throwIfAborted();
  if (!(result instanceof Blob)) throw new Error("Impossible de créer le fichier PowerPoint.");
  return { file: result, slides };
}
