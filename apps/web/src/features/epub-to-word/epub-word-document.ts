import type { preparePrintableEpub } from "../epub-to-pdf/printable-epub";
import { encodeCanvasImage } from "../image-conversion/infrastructure/raster-image";
import { wordImageDrawing } from "../word-shared/word-image";
import { documentRelationshipsNamespace, packageWordDocument } from "../word-shared/word-package";
import { renderWordBlocks, structuredWordStyles, wordA4Layout, wordParagraph, wordTextRun } from "../word-shared/structured-word";

type Book = Awaited<ReturnType<typeof preparePrintableEpub>>;

export async function createEpubWordDocument(book: Book, signal: AbortSignal): Promise<Blob> {
  const entries: Record<string, Uint8Array> = {};
  const relationships: string[] = [];
  const drawings = new Map<HTMLImageElement, string>();
  const assets = new Map<string, number>();
  let total = 0;
  for (const image of book.content.querySelectorAll("img")) {
    signal.throwIfAborted();
    const blob = book.imageAssets.get(image.src);
    if (!blob || !image.naturalWidth || !image.naturalHeight) continue;
    let id = assets.get(image.src);
    if (!id) {
      id = assets.size + 1;
      const jpeg = blob.type === "image/jpeg";
      const embedded = blob.type === "image/webp"
        ? (await encodeCanvasImage(image, image.naturalWidth, image.naturalHeight, "png", { alpha: true }, signal)).blob
        : blob;
      total += embedded.size;
      if (total > 64 * 1024 * 1024) throw new Error("Les illustrations dépassent la limite de 64 Mo pour le document Word.");
      const path = `media/illustration-${id}.${jpeg ? "jpg" : "png"}`;
      entries[`word/${path}`] = new Uint8Array(await embedded.arrayBuffer());
      relationships.push(`<Relationship Id="rId${id}" Type="${documentRelationshipsNamespace}/image" Target="${path}"/>`);
      assets.set(image.src, id);
    }
    const scale = Math.min(.75, 468 / image.naturalWidth, 650 / image.naturalHeight);
    drawings.set(image, `<w:r>${wordImageDrawing(id, image.naturalWidth * scale, image.naturalHeight * scale, image.alt, drawings.size + 1)}</w:r>`);
  }

  signal.throwIfAborted();
  const title = wordParagraph(wordTextRun(book.title), '<w:pStyle w:val="Title"/>');
  const author = book.author ? wordParagraph(wordTextRun(book.author, { italic: true })) : "";
  const sections = Array.from(book.content.children, (chapter, index) =>
    (index ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : "") + renderWordBlocks(chapter as HTMLElement, drawings));
  return packageWordDocument(title + author + sections.join("") + wordA4Layout, {
    entries: assets.size ? entries : undefined, styles: structuredWordStyles, relationships: relationships.join(""),
  });
}
