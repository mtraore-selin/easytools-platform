import type { preparePrintableEpub } from "../epub-to-pdf/printable-epub";
import { encodeCanvasImage } from "../image-conversion/infrastructure/raster-image";
import { wordImageDrawing } from "../word-shared/word-image";
import { cleanWordText, documentRelationshipsNamespace, escapeXml, packageWordDocument, wordNamespace } from "../word-shared/word-package";

type Book = Awaited<ReturnType<typeof preparePrintableEpub>>;

const headings = Array.from({ length: 6 }, (_value, index) => {
  const id = index + 1;
  return `<w:style w:type="paragraph" w:styleId="Heading${id}"><w:name w:val="heading ${id}"/>
    <w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/>
    <w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${index}"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="${Math.max(24, 36 - index * 3)}"/></w:rPr></w:style>`;
}).join("");
const styles = `<w:styles xmlns:w="${wordNamespace}">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="140"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="23"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/></w:rPr></w:style>
${headings}</w:styles>`;

const inlineTags = new Set(["b", "br", "code", "em", "i", "img", "small", "span", "strong", "sub", "sup"]);
type RunStyle = { bold?: boolean; italic?: boolean; code?: boolean; script?: string };

function textRun(value: string, style: RunStyle = {}) {
  const properties = `${style.bold ? "<w:b/>" : ""}${style.italic ? "<w:i/>" : ""}
    ${style.code ? '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>' : ""}
    ${style.script ? `<w:vertAlign w:val="${style.script}"/>` : ""}`;
  const text = escapeXml(cleanWordText(value));
  return text ? `<w:r><w:rPr>${properties}</w:rPr><w:t xml:space="preserve">${text}</w:t></w:r>` : "";
}

function paragraph(runs: string, properties = "") {
  return `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ""}${runs}</w:p>`;
}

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

  function inline(node: Node, style: RunStyle = {}): string {
    if (node.nodeType === Node.TEXT_NODE) return textRun(node.textContent?.replace(/[\t\n\r ]+/g, " ") ?? "", style);
    if (!(node instanceof HTMLElement)) return "";
    const tag = node.localName;
    if (tag === "br") return "<w:r><w:br/></w:r>";
    if (node instanceof HTMLImageElement) return drawings.get(node) ?? textRun(node.alt, style);
    const inner: RunStyle = {
      bold: style.bold || tag === "b" || tag === "strong",
      italic: style.italic || tag === "i" || tag === "em",
      code: style.code || tag === "code",
      script: tag === "sub" ? "subscript" : tag === "sup" ? "superscript" : style.script,
    };
    return Array.from(node.childNodes, (child) => inline(child, inner)).join("");
  }

  function blocks(parent: HTMLElement, prefix = "", depth = 0): string {
    const output: string[] = [];
    let text = prefix;
    const flush = () => {
      if (text) output.push(paragraph(text, depth ? `<w:ind w:left="${depth * 240}"/>` : ""));
      text = "";
    };
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (text || child.textContent?.trim()) text += inline(child);
        continue;
      }
      if (!(child instanceof HTMLElement)) continue;
      const tag = child.localName;
      if (inlineTags.has(tag)) {
        text += inline(child);
        continue;
      }
      if (tag === "p" && text === prefix && prefix) {
        text += inline(child);
        flush();
        continue;
      }
      flush();
      if (/^h[1-6]$/.test(tag)) {
        output.push(paragraph(inline(child), `<w:pStyle w:val="Heading${tag[1]}"/>`));
      } else if (tag === "ol" || tag === "ul") {
        const items = Array.from(child.children).filter((item): item is HTMLElement => item instanceof HTMLElement && item.localName === "li");
        output.push(...items.map((item, index) => blocks(item, textRun(tag === "ol" ? `${index + 1}. ` : "• "), Math.min(7, depth + 1))));
      } else if (child instanceof HTMLTableElement) {
        output.push(table(child));
      } else if (tag === "pre") {
        output.push(paragraph((child.textContent ?? "").split(/\r?\n/).map((line) => textRun(line, { code: true })).join("<w:r><w:br/></w:r>")));
      } else {
        output.push(blocks(child, "", depth));
      }
    }
    flush();
    return output.join("");
  }

  function table(element: HTMLTableElement) {
    const rows = Array.from(element.rows);
    if (!rows.length) return blocks(element);
    const columnCount = rows.reduce((count, row) => Math.max(count, row.cells.length), 1);
    const cellWidth = Math.floor(9360 / columnCount);
    return `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"]
      .map((side) => `<w:${side} w:val="single" w:sz="4" w:color="CBD5E1"/>`).join("")}</w:tblBorders></w:tblPr>
<w:tblGrid>${Array.from({ length: columnCount }, () => `<w:gridCol w:w="${cellWidth}"/>`).join("")}</w:tblGrid>
${rows.map((row) => `<w:tr>${Array.from(row.cells, (cell) => {
  const header = cell.localName === "th";
  return `<w:tc><w:tcPr><w:tcW w:w="${cellWidth}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:fill="EEF3F8"/>' : ""}</w:tcPr>
${(header ? paragraph(inline(cell, { bold: true })) : blocks(cell)) || "<w:p/>"}</w:tc>`;
}).join("")}</w:tr>`).join("")}</w:tbl>`;
  }

  signal.throwIfAborted();
  const title = paragraph(textRun(book.title), '<w:pStyle w:val="Title"/>');
  const author = book.author ? paragraph(textRun(book.author, { italic: true })) : "";
  const sections = Array.from(book.content.children, (chapter, index) =>
    (index ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : "") + blocks(chapter as HTMLElement));
  return packageWordDocument(title + author + sections.join("") + `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>
<w:pgMar w:top="1134" w:right="1273" w:bottom="1134" w:left="1273" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`, {
    entries: assets.size ? entries : undefined, styles, relationships: relationships.join(""),
  });
}
