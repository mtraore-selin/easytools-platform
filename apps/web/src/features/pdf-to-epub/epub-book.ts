import { strToU8, zipSync, type Zippable } from "fflate";
import type { PdfTextPage } from "../extract-pdf-text/infrastructure/extract-pdf-text";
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

function xhtml(title: string, body: string, language = "und") {
  return `${declaration}<html xmlns="${xhtmlNamespace}" xmlns:epub="${epubNamespace}" lang="${language}" xml:lang="${language}">
<head><title>${title}</title><link rel="stylesheet" type="text/css" href="book.css"/></head>
<body>${body}</body></html>`;
}

export function createEpubBook(title: string, pages: readonly PdfTextPage[]) {
  const name = escapeXml(cleanXmlText(title).trim()) || "Document";
  const chapters = pages.flatMap(({ number, text }) => {
    const paragraphs = epubParagraphs(text);
    return paragraphs.length ? [{ id: `page-${number}`, label: `Page ${number}`, paragraphs }] : [];
  });
  if (!chapters.length) throw new Error("Aucun texte sélectionnable trouvé dans ce PDF.");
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
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>
    <item id="style" href="book.css" media-type="text/css"/>
    ${chapters.map(({ id }) => `<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`).join("\n")}
  </manifest>
  <spine>${chapters.map(({ id }) => `<itemref idref="${id}"/>`).join("")}</spine>
</package>`),
    "EPUB/nav.xhtml": strToU8(xhtml("Sommaire", `<nav epub:type="toc" id="toc">
<h1>Sommaire</h1><ol>${chapters.map(({ id, label }) => `<li><a href="${id}.xhtml">${label}</a></li>`).join("")}</ol>
</nav>`, "fr")),
    "EPUB/book.css": strToU8("body{line-height:1.55}h1{font-size:1.35em}p{margin:0 0 .85em;overflow-wrap:break-word}"),
  };
  for (const { id, label, paragraphs } of chapters) {
    files[`EPUB/${id}.xhtml`] = strToU8(xhtml(`${name} — ${label}`, `<section>
<h1 lang="fr" xml:lang="fr">${label}</h1>
${paragraphs.map((paragraph) => `<p dir="auto">${escapeXml(paragraph)}</p>`).join("\n")}
</section>`));
  }
  return new Blob([zipSync(files, { level: 6 })], { type: mimeType });
}
