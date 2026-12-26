import { strToU8, zipSync } from "fflate";

const xmlDeclaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const wordNamespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
export const documentRelationshipsNamespace = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const docxMimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function packageWordDocument(body: string, media?: {
  readonly entries: Record<string, Uint8Array>;
  readonly relationships: string;
}): Blob {
  const contentTypes = `${xmlDeclaration}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  ${media ? '<Default Extension="png" ContentType="image/png"/>' : ""}
  <Override PartName="/word/document.xml" ContentType="${docxMimeType}.main+xml"/>
</Types>`;

  const relationships = `${xmlDeclaration}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="${documentRelationshipsNamespace}/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  const document = `${xmlDeclaration}
<w:document xmlns:w="${wordNamespace}" xmlns:r="${documentRelationshipsNamespace}"><w:body>${body}</w:body></w:document>`;
  const entries = {
    "[Content_Types].xml": strToU8(contentTypes),
    "_rels/.rels": strToU8(relationships),
    "word/document.xml": strToU8(document),
    ...media?.entries,
  };
  if (media) {
    Object.assign(entries, {
      "word/_rels/document.xml.rels": strToU8(`${xmlDeclaration}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${media.relationships}</Relationships>`),
    });
  }
  const archive = zipSync(entries, { level: media ? 0 : 6 });
  return new Blob([archive], { type: docxMimeType });
}

export function cleanWordText(text: string): string {
  // Keep the XML 1.0 character set, including tabs, line breaks and supplementary Unicode.
  return Array.from(text).filter((character) => {
    const point = character.codePointAt(0)!;
    return point === 9 || point === 10 || point === 13
      || (point >= 0x20 && point <= 0xd7ff) || (point >= 0xe000 && point <= 0xfffd) || point >= 0x10000;
  }).join("");
}

function textRun(line: string): string {
  return line.split("\t").map((part) => {
    const escaped = part.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return `<w:t xml:space="preserve">${escaped}</w:t>`;
  }).join("<w:tab/>");
}

export function createWordDocument(pages: readonly string[]): Blob {
  const paragraphs = pages.flatMap((page, pageIndex) => page.split(/\r\n|\n|\r/).map((line, lineIndex) => {
    const pageBreak = pageIndex > 0 && lineIndex === 0 ? "<w:pageBreakBefore/>" : "";
    return `<w:p><w:pPr>${pageBreak}<w:spacing w:after="0"/></w:pPr><w:r>${textRun(line)}</w:r></w:p>`;
  }));
  return packageWordDocument(`${paragraphs.join("")}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`);
}
