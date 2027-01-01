import { strToU8, zipSync } from "fflate";
import { cleanWordText, documentRelationshipsNamespace, escapeXml } from "../word-shared/word-package";

const spreadsheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const packageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";
const documentType = "application/vnd.openxmlformats-officedocument.spreadsheetml";
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

export interface ExcelTable {
  readonly name: string;
  readonly rows: readonly (readonly string[])[];
}

export function excelColumn(index: number) {
  let label = "";
  for (let position = index + 1; position > 0; position = Math.floor((position - 1) / 26)) {
    label = String.fromCharCode(65 + (position - 1) % 26) + label;
  }
  return label;
}

function numericValue(text: string): string | undefined {
  const match = /^([-−]?)(0|[1-9]\d*|[1-9]\d{0,2}(?:[ \u00a0\u202f]\d{3})+)(?:[,.](\d+))?$/u.exec(text);
  if (!match) return;
  const [, sign, whole, fractional] = match;
  const digits = whole.replace(/\s/gu, "");
  if (digits.length + (fractional?.length ?? 0) > 15) return;
  // A single separator followed by three digits can represent a thousands separator.
  if (fractional?.length === 3 && whole === digits && digits !== "0" && digits.length <= 3) return;
  return `${sign ? "-" : ""}${digits}${fractional ? `.${fractional}` : ""}`;
}

function worksheet(rows: ExcelTable["rows"]): string {
  const widths: number[] = [];
  const content = rows.map((row, rowIndex) => {
    const number = rowIndex + 1;
    const cells = row.map((text, column) => {
      if (text.length > 32_767) throw new Error("Une cellule dépasse la longueur maximale prise en charge par Excel.");
      widths[column] = Math.min(50, Math.max(widths[column] ?? 10, text.length + 2));
      const reference = excelColumn(column) + number;
      const numberValue = numericValue(text);
      if (numberValue !== undefined) return `<c r="${reference}" t="n"><v>${numberValue}</v></c>`;
      const literal = cleanWordText(text).replace(/_(?=x[\da-f]{4}_)/gi, "_x005F_");
      return `<c r="${reference}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(literal)}</t></is></c>`;
    }).join("");
    return `<row r="${number}">${cells}</row>`;
  }).join("");
  const columns = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
  return `${xml}<worksheet xmlns="${spreadsheet}"><cols>${columns}</cols><sheetData>${content}</sheetData></worksheet>`;
}

export function createExcelWorkbook(tables: readonly ExcelTable[]): Blob {
  const relationship = (id: number, kind: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${documentRelationshipsNamespace}/${kind}" Target="${target}"/>`;
  const relationships = (children: string) => `${xml}<Relationships xmlns="${packageRelationships}">${children}</Relationships>`;
  const sheets = tables.map((table, index) => ({
    table, id: index + 1, path: `worksheets/sheet${index + 1}.xml`,
  }));
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Override PartName="/xl/workbook.xml" ContentType="${documentType}.sheet.main+xml"/>
${sheets.map(({ path }) => `<Override PartName="/xl/${path}" ContentType="${documentType}.worksheet+xml"/>`).join("")}</Types>`),
    "_rels/.rels": strToU8(relationships(relationship(1, "officeDocument", "xl/workbook.xml"))),
    "xl/workbook.xml": strToU8(`${xml}<workbook xmlns="${spreadsheet}" xmlns:r="${documentRelationshipsNamespace}"><sheets>
${sheets.map(({ id, table }) => `<sheet name="${escapeXml(table.name)}" sheetId="${id}" r:id="rId${id}"/>`).join("")}</sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(relationships(sheets.map(({ id, path }) => relationship(id, "worksheet", path)).join(""))),
  };
  for (const { table, path } of sheets) files[`xl/${path}`] = strToU8(worksheet(table.rows));
  return new Blob([zipSync(files)], { type: `${documentType}.sheet` });
}
