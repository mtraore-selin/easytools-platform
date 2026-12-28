import { strToU8, zipSync, type Zippable } from "fflate";
import type { PdfTextPage } from "../extract-pdf-text/infrastructure/extract-pdf-text";
import type { PositionedPdfText } from "../pdf-shared/positioned-pdf-text";
import { cleanWordText as cleanXmlText, escapeXml } from "../word-shared/word-package";

const mimeType = "application/epub+zip";
const packageFile = "EPUB/book.opf";
const declaration = '<?xml version="1.0" encoding="UTF-8"?>';
const xhtmlNamespace = "http://www.w3.org/1999/xhtml";
const epubNamespace = "http://www.idpf.org/2007/ops";

export function epubParagraphs(text: string): string[] {
  return cleanXmlText(text)
    .split(/\r?\n[\t ]*\r?\n|\r?\n(?=[\t ]*(?:[•◦▪–-]\s|\d+[.)]\s))/u)
    .map((paragraph) => paragraph.trim().replace(/\u00ad[\t ]*\r?\n[\t ]*/gu, "").replace(/[\t\r\n ]+/gu, " "))
    .filter(Boolean);
}

function xhtml(title: string, body: string, language = "und", extraHead = "") {
  return `${declaration}<html xmlns="${xhtmlNamespace}" xmlns:epub="${epubNamespace}" lang="${language}" xml:lang="${language}">
<head><title>${title}</title><link rel="stylesheet" type="text/css" href="book.css"/>${extraHead}</head>
<body>${body}</body></html>`;
}

interface Chapter {
  id: string;
  body: string;
  label: string;
  head?: string;
}

function packageEpub(title: string, chapters: readonly Chapter[], images?: Record<string, Uint8Array>) {
  const name = escapeXml(cleanXmlText(title).trim()) || "Document";
  const fixed = !!images;
  const identifier = `urn:uuid:${crypto.randomUUID()}`;
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const files: Zippable = {
    mimetype: [strToU8(mimeType), { level: 0 }],
    "META-INF/container.xml": strToU8(`${declaration}
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="${packageFile}" media-type="application/oebps-package+xml"/></rootfiles></container>`),
    [packageFile]: strToU8(`${declaration}
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">${identifier}</dc:identifier>
    <dc:title>${name}</dc:title><dc:language>und</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
    ${fixed ? '<meta property="rendition:layout">pre-paginated</meta><meta property="rendition:spread">none</meta>' : ""}
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>
    <item id="style" href="book.css" media-type="text/css"/>
    ${chapters.map(({ id }) => `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`).join("\n")}
    ${Object.keys(images ?? {}).map((id) => `<item id="${id}-image" href="${id}.png" media-type="image/png"/>`).join("\n")}
  </manifest>
  <spine>${chapters.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>
</package>`),
    "EPUB/nav.xhtml": strToU8(xhtml("Sommaire", `<nav epub:type="toc" id="toc">
<h1>Sommaire</h1><ol>${chapters.map(({ id, label }) => `<li><a href="${id}.xhtml">${label}</a></li>`).join("")}</ol>
</nav>`, "fr")),
    "EPUB/book.css": strToU8(fixed
      ? `html,body{margin:0;padding:0}
.fixed-page{position:relative;overflow:hidden}
.fixed-page img{display:block}
.pdf-text-layer{position:absolute;top:0;right:0;bottom:0;left:0;-webkit-user-select:text;user-select:text}
.pdf-text-layer span{position:absolute;white-space:pre;line-height:1;font-family:sans-serif;transform-origin:0 0;color:transparent;-webkit-text-fill-color:transparent}
.pdf-text-layer ::selection{background:rgba(50,115,230,.32);color:transparent}`
      : "body{line-height:1.55}h1{font-size:1.35em}p{margin:0 0 .85em;overflow-wrap:break-word}"),
  };
  for (const { id, label, body, head } of chapters) {
    files[`EPUB/${id}.xhtml`] = strToU8(xhtml(`${name} — ${label}`, body, "und", head));
  }
  for (const [id, image] of Object.entries(images ?? {})) {
    files[`EPUB/${id}.png`] = [image, { level: 0 }];
  }
  return new Blob([zipSync(files, { level: 6 })], { type: mimeType });
}

export function createEpubBook(title: string, pages: readonly PdfTextPage[]) {
  const chapters = pages.flatMap(({ number, text }) => {
    const paragraphs = epubParagraphs(text);
    const label = `Page ${number}`;
    return paragraphs.length ? [{
      id: `page-${number}`, label,
      body: `<section><h1 lang="fr" xml:lang="fr">${label}</h1>
${paragraphs.map((paragraph) => `<p dir="auto">${escapeXml(paragraph)}</p>`).join("\n")}</section>`,
    }] : [];
  });
  if (!chapters.length) throw new Error("Aucun texte sélectionnable trouvé dans ce PDF.");
  return packageEpub(title, chapters);
}

export interface FixedEpubPage {
  readonly number: number;
  readonly width: number;
  readonly height: number;
  readonly image: Blob;
  readonly text: readonly PositionedPdfText[];
}

function fixedPageText(runs: readonly PositionedPdfText[]) {
  if (!runs.some(({ text }) => text.trim())) return "";
  const spans = runs.map(({ text, left, top, size, angle, stretch, direction, endOfLine }) => {
    const value = escapeXml(cleanXmlText(text));
    const style = `left:${left.toFixed(3)}px;top:${top.toFixed(3)}px;font-size:${size.toFixed(3)}px;transform:rotate(${angle.toFixed(6)}rad) scaleX(${stretch.toFixed(5)})`;
    const span = value ? `<span dir="${direction}" style="${style}">${value}</span>` : "";
    return span + (endOfLine ? "<br/>\n" : "");
  }).join("");
  return `<div class="pdf-text-layer">${spans}</div>`;
}

export async function createFixedEpubBook(title: string, pages: readonly FixedEpubPage[]) {
  const images: Record<string, Uint8Array> = {};
  const chapters: Chapter[] = [];
  if (!pages.length) throw new Error("Ce PDF ne contient aucune page.");
  for (const { number, width, height, image, text } of pages) {
    const id = `page-${number}`;
    const label = `Page ${number}`;
    images[id] = new Uint8Array(await image.arrayBuffer());
    chapters.push({
      id, label,
      head: `<meta name="viewport" content="width=${width}, height=${height}"/>`,
      body: `<div class="fixed-page"><img src="${id}.png" width="${width}" height="${height}" alt="${label} du PDF"/>${fixedPageText(text)}</div>`,
    });
  }
  return packageEpub(title, chapters, images);
}
