import { wordImageDrawing } from "../../word-shared/word-image";
import { waitForPdf } from "../../pdf-shared/local-extraction-pdf";
import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { documentRelationshipsNamespace, packageWordDocument } from "../../word-shared/word-package";

const maxImageBytes = 64 * 1024 * 1024;
const maxPagePoints = 22 * 72;
const maxRenderEdge = 2_500;
function imageParagraph(id: number, width: number, height: number, section: string) {
  return `<w:p><w:pPr>
<w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/>
<w:rPr><w:sz w:val="2"/></w:rPr>${section}
</w:pPr><w:r><w:rPr><w:sz w:val="2"/></w:rPr>${wordImageDrawing(id, width, height)}</w:r></w:p>`;
}

export async function convertPdfToVisualWord(
  file: File,
  signal: AbortSignal,
  onPage: (page: number, total: number) => void,
): Promise<{ blob: Blob; preview: Blob; totalPages: number }> {
  const source = await openPdfPreview(file, signal, "word");
  const canvas = document.createElement("canvas");
  try {
    const entries: Record<string, Uint8Array> = {};
    const paragraphs: string[] = [];
    const relationships: string[] = [];
    let preview: Blob | undefined;
    let bytes = 0;
    for (let page = 1; page <= source.pageCount; page++) {
      signal.throwIfAborted();
      onPage(page, source.pageCount);
      const { pageWidth, pageHeight } = await source.render(page, canvas, signal, maxRenderEdge);
      const png = await waitForPdf(new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png")), signal);
      if (png?.type !== "image/png") throw new Error(`Impossible de préparer la page ${page}.`);
      bytes += png.size;
      if (bytes > maxImageBytes) throw new Error("Le document Word dépasserait 64 Mo. Divisez le PDF en plusieurs fichiers.");
      const path = `media/page-${page}.png`;
      entries[`word/${path}`] = new Uint8Array(await waitForPdf(png.arrayBuffer(), signal));
      relationships.push(`<Relationship Id="rId${page}" Type="${documentRelationshipsNamespace}/image" Target="${path}"/>`);
      preview ??= png;

      const scale = Math.min(1, maxPagePoints / Math.max(pageWidth, pageHeight));
      const width = pageWidth * scale;
      const height = pageHeight * scale;
      const orientation = width > height ? "landscape" : "portrait";
      const section = `<w:sectPr><w:type w:val="nextPage"/>
<w:pgSz w:w="${Math.max(1, Math.round(width * 20))}" w:h="${Math.max(1, Math.round(height * 20))}" w:orient="${orientation}"/>
<w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
      // Reserve a small amount of space for the paragraph baseline in Word and Pages.
      const imageScale = 1 - Math.min(3 / height, 0.02);
      const last = page === source.pageCount;
      paragraphs.push(imageParagraph(page, width * imageScale, height * imageScale, last ? "" : section));
      if (last) paragraphs.push(section);
    }

    if (!preview) throw new Error("Ce PDF ne contient aucune page.");
    signal.throwIfAborted();
    return {
      blob: packageWordDocument(paragraphs.join(""), { entries, relationships: relationships.join("") }),
      preview,
      totalPages: source.pageCount,
    };
  } finally {
    canvas.width = canvas.height = 0;
    source.close();
  }
}
