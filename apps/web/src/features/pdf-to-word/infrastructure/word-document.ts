import { strToU8, zipSync } from "fflate";
import type { WordPage, WordRun } from "./word-layout";
import { detectWordTable } from "./word-table";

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

function escapeXml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function styledRun(run: WordRun): string {
  const font = escapeXml(cleanWordText(run.font));
  const size = Math.max(2, Math.min(1638, Math.round(run.size * 2)));
  const content = run.text.split(/([\t\n])/).map((text) =>
    text === "\t" ? "<w:tab/>" : text === "\n" ? "<w:br/>" : `<w:t xml:space="preserve">${escapeXml(text)}</w:t>`).join("");
  return `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:eastAsia="${font}" w:cs="${font}"/>
${run.bold ? "<w:b/>" : ""}${run.italic ? "<w:i/>" : ""}${run.color ? `<w:color w:val="${run.color}"/>` : ""}
<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>
${run.shading ? `<w:shd w:val="clear" w:fill="${run.shading}"/>` : ""}
${run.script ? `<w:vertAlign w:val="${run.script}"/>` : ""}</w:rPr>${content}</w:r>`;
}

function tableMarkup(table: NonNullable<ReturnType<typeof detectWordTable>>, pageLeft: number): string {
  const { widths, left, rows } = table;
  const edges = ["top", "left", "bottom", "right", "insideH", "insideV"];
  const borders = edges.map((edge) => `<w:${edge} w:val="single" w:sz="4" w:color="CBD5E1"/>`).join("");
  const grid = widths.map((width) => `<w:gridCol w:w="${width}"/>`).join("");
  const content = rows.map(({ cells }) => `<w:tr>${cells.map((runs, index) => {
    const fill = runs.find(({ shading }) => shading)?.shading;
    const shading = fill ? `<w:shd w:val="clear" w:fill="${fill}"/>` : "";
    return `<w:tc><w:tcPr><w:tcW w:w="${widths[index]}" w:type="dxa"/>${shading}</w:tcPr>
<w:p><w:pPr><w:spacing w:before="80" w:after="80"/></w:pPr>${runs.map((run) => styledRun({ ...run, shading: undefined })).join("")}</w:p></w:tc>`;
  }).join("")}</w:tr>`).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((sum, width) => sum + width, 0)}" w:type="dxa"/>
<w:tblInd w:w="${Math.max(0, left - pageLeft)}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/>
</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${content}</w:tbl>`;
}

export function createWordDocument(pages: readonly WordPage[]): Blob {
  const body = pages.flatMap((page, pageIndex) => {
    const pageLeft = Math.round(page.lines.reduce((left, line) => Math.min(left, line.x), page.width / 2) * 20);
    const section = `<w:sectPr><w:type w:val="nextPage"/>
<w:pgSz w:w="${Math.max(1, Math.round(page.width * 20))}" w:h="${Math.max(1, Math.round(page.height * 20))}" w:orient="${page.width > page.height ? "landscape" : "portrait"}"/>
<w:pgMar w:top="${Math.round(page.top * 20)}" w:right="0" w:bottom="0" w:left="${pageLeft}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
    const last = pageIndex === pages.length - 1;
    const paragraphs: string[] = [];
    for (let lineIndex = 0; lineIndex < page.lines.length; lineIndex++) {
      const line = page.lines[lineIndex];
      const pageBreak = pageIndex > 0 && lineIndex === 0 ? "<w:pageBreakBefore/>" : "";
      const table = detectWordTable(page.lines, lineIndex, page.width);
      if (table) {
        if (pageBreak) paragraphs.push(`<w:p><w:pPr><w:keepNext/>${pageBreak}<w:spacing w:line="20" w:lineRule="exact"/></w:pPr></w:p>`);
        paragraphs.push(tableMarkup(table, pageLeft));
        lineIndex += table.consumedLines - 1;
        if (!last && lineIndex === page.lines.length - 1) paragraphs.push(`<w:p><w:pPr>${section}</w:pPr></w:p>`);
        continue;
      }
      const tabs = line.tabs.map((position) => `<w:tab w:val="left" w:pos="${Math.max(0, Math.round(position * 20) - pageLeft)}"/>`).join("");
      const fontSize = line.runs.reduce((largest, { size }) => Math.max(largest, size), 1);
      const next = page.lines[lineIndex + 1];
      const keepNext = fontSize >= 13 && line.runs[0].bold && next?.runs[0].bold
        && Math.abs(next.runs[0].size - line.runs[0].size) <= 1 && Math.abs(next.x - line.x) <= 4
        && next.baseline - line.baseline <= fontSize * 1.6;
      const paragraphSection = !last && lineIndex === page.lines.length - 1 ? section : "";
      paragraphs.push(`<w:p><w:pPr>${keepNext ? "<w:keepNext/>" : ""}${pageBreak}${tabs ? `<w:tabs>${tabs}</w:tabs>` : ""}
<w:spacing w:before="${Math.round(line.before * 20)}" w:after="0" w:line="${Math.round(fontSize * 24)}" w:lineRule="atLeast"/>
<w:ind w:left="${Math.max(0, Math.round(line.x * 20) - pageLeft)}"/>${paragraphSection}</w:pPr>${line.runs.map(styledRun).join("")}</w:p>`);
    }
    return last ? [...paragraphs, section] : paragraphs;
  });
  return packageWordDocument(body.join(""));
}
