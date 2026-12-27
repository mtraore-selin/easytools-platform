import PptxGenJS from "pptxgenjs";
import { waitForPdf } from "../pdf-shared/local-extraction-pdf";
import { extractStyledPdf } from "../pdf-to-word/infrastructure/extract-styled-pdf";
import { asDataUrl } from "../presentation-shared/as-data-url";
import { openPdfPreview } from "../sign-pdf/infrastructure/pdf-preview";
import { cleanWordText, escapeXml } from "../word-shared/word-package";
import { fitPdfPage, layoutPdfSlide, slideBackground, type PdfSlide } from "./slide-layout";

export type PowerPointMode = "text" | "visual";
const maxMediaBytes = 64 * 1024 * 1024;
type Progress = (page: number, total: number) => void;

async function imageSlides(file: File, signal: AbortSignal, progress: Progress): Promise<PdfSlide[]> {
  const source = await openPdfPreview(file, signal, "export");
  const canvas = document.createElement("canvas");
  try {
    const slides: PdfSlide[] = [];
    let bytes = 0;
    for (let number = 1; number <= source.pageCount; number++) {
      signal.throwIfAborted();
      progress(number, source.pageCount);
      const size = await source.render(number, canvas, signal, 2300);
      const png = await waitForPdf(new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png")), signal);
      const error = `Impossible d’intégrer la page ${number}.`;
      if (png?.type !== "image/png") throw new Error(error);
      bytes += png.size;
      if (bytes > maxMediaBytes) throw new Error("Les images dépassent 64 Mo. Divisez le PDF en plusieurs fichiers.");
      const data = await waitForPdf(asDataUrl(png, error), signal);
      slides.push({ kind: "image", page: fitPdfPage(size.width, size.height).page, data });
    }
    return slides;
  } finally {
    canvas.width = canvas.height = 0;
    source.close();
  }
}

async function textSlides(file: File, signal: AbortSignal, progress: Progress): Promise<PdfSlide[]> {
  const { pages, pageNumbers, totalPages } = await extractStyledPdf(file, signal, progress);
  signal.throwIfAborted();
  const byPage = new Map(pageNumbers.map((number, index) => [number, pages[index]]));
  if (!byPage.size) return [];
  return Array.from({ length: totalPages }, (_, index) => {
    const page = byPage.get(index + 1);
    return page ? layoutPdfSlide(page) : { kind: "blank" };
  });
}

export async function convertPdfToPowerPoint(file: File, mode: PowerPointMode, signal: AbortSignal, progress: Progress) {
  const slides = mode === "visual" ? await imageSlides(file, signal, progress) : await textSlides(file, signal, progress);
  signal.throwIfAborted();
  if (!slides.length) return { blob: null, slides };
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = file.name.replace(/\.pdf$/i, "");
  let textBoxes = 0;
  for (const [index, model] of slides.entries()) {
    signal.throwIfAborted();
    const slide = pptx.addSlide();
    slide.background = { color: slideBackground };
    if (model.kind === "blank") continue;
    if (model.kind === "image") {
      slide.addImage({ ...model.page, data: model.data, altText: `Page ${index + 1} du PDF` });
      continue;
    }
    textBoxes += model.boxes.length;
    if (textBoxes > 30_000) throw new Error("Cette présentation dépasserait 30 000 zones de texte. Divisez le PDF en plusieurs fichiers.");
    slide.addShape(pptx.ShapeType.rect, { ...model.page, fill: { color: "FFFFFF" }, line: { type: "none" } });
    for (const { runs, ...box } of model.boxes) {
      slide.addText(runs.map((run) => ({
        text: run.text,
        options: {
          fontFace: escapeXml(cleanWordText(run.font)), fontSize: Math.max(1, run.size),
          bold: run.bold, italic: run.italic, color: run.color ?? "15223A", highlight: run.shading,
          subscript: run.script === "subscript", superscript: run.script === "superscript",
        },
      })), { ...box, margin: 0, valign: "top", wrap: false });
    }
  }
  // PNG images are already compressed.
  const blob = await waitForPdf(pptx.write({ outputType: "blob", compression: mode === "text" }), signal);
  if (!(blob instanceof Blob)) throw new Error("Impossible de créer le fichier PowerPoint.");
  return { blob, slides };
}
