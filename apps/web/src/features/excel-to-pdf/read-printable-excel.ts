import { excelToPdfTool } from "@easytools/tool-manifest";
import { readDocumentZip } from "../document-print/read-document-zip";
import { resolveBookPath } from "../epub-to-pdf/read-epub";

const invalidExcel = "Impossible de lire ce classeur. Choisissez un fichier XLSX valide et sans mot de passe.";
const workbookPath = "xl/workbook.xml";
const workbookType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
const maxRows = 1_048_576;
const maxColumns = 16_384;
const maxCells = 30_000;

export interface PrintableCell {
  readonly text: string;
  readonly style?: CellStyle;
  readonly columns?: number;
  readonly rows?: number;
}

export interface PrintableSheet {
  readonly name: string;
  readonly widths: readonly number[];
  readonly rows: readonly (readonly PrintableCell[])[];
}

interface CellStyle {
  readonly align?: string;
  readonly color?: string;
  readonly fill?: string;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly numberFormat?: string;
}

const all = (node: Document | Element, tag: string) => Array.from(node.getElementsByTagNameNS("*", tag));
const children = (node: Element | undefined, tag: string) => Array.from(node?.children ?? []).filter((element) => element.localName === tag);
const child = (node: Element | undefined, tag: string) => children(node, tag)[0];

function readXml(bytes: Uint8Array | undefined) {
  if (!bytes) throw new Error(invalidExcel);
  const text = new TextDecoder().decode(bytes);
  if (/<!DOCTYPE/i.test(text)) throw new Error(invalidExcel);
  const xml = new DOMParser().parseFromString(text, "application/xml");
  if (all(xml, "parsererror").length) throw new Error(invalidExcel);
  return xml;
}

function readText(node: Element | undefined) {
  return Array.from(node?.children ?? [], (element) => {
    if (element.localName === "t") return element.textContent ?? "";
    if (element.localName === "r") return child(element, "t")?.textContent ?? "";
    return "";
  }).join("").replace(/_x([0-9a-f]{4})_/gi, (_escape, code: string) => String.fromCharCode(parseInt(code, 16)));
}

function reference(value: string) {
  const match = /^([A-Z]{1,3})([1-9]\d{0,6})$/i.exec(value);
  if (!match) throw new Error(invalidExcel);
  const column = Array.from(match[1].toUpperCase()).reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0);
  const row = Number(match[2]);
  if (column > maxColumns || row > maxRows) throw new Error(invalidExcel);
  return { row, column };
}

function color(node: Element | undefined) {
  const value = node?.getAttribute("rgb") ?? "";
  return /^(?:[0-9a-f]{2})?[0-9a-f]{6}$/i.test(value) ? `#${value.slice(-6)}` : undefined;
}

const builtinFormats: Record<number, string> = {
  1: "0", 2: "0.00", 3: "#,##0", 4: "#,##0.00", 9: "0%", 10: "0.00%",
  14: "d/m/yyyy", 15: "d mmm yy", 16: "d mmm", 17: "mmm yyyy",
  18: "h:mm", 19: "h:mm:ss", 20: "h:mm", 21: "h:mm:ss", 22: "d/m/yyyy h:mm",
};

function readStyles(xml: Document) {
  const root = xml.documentElement;
  const fonts = children(child(root, "fonts"), "font");
  const fills = children(child(root, "fills"), "fill");
  const formats = new Map(all(xml, "numFmt").map((format) => [
    Number(format.getAttribute("numFmtId")), format.getAttribute("formatCode") ?? "",
  ]));
  return children(child(root, "cellXfs"), "xf").map((style): CellStyle => {
    const font = fonts[Number(style.getAttribute("fontId"))];
    const fill = child(fills[Number(style.getAttribute("fillId"))], "patternFill");
    const alignment = child(style, "alignment")?.getAttribute("horizontal");
    const format = Number(style.getAttribute("numFmtId"));
    return {
      align: alignment === "center" || alignment === "left" || alignment === "right" ? alignment : undefined,
      color: color(child(font, "color")),
      fill: fill?.getAttribute("patternType") === "solid" ? color(child(fill, "fgColor")) : undefined,
      bold: !!child(font, "b") && child(font, "b")?.getAttribute("val") !== "0",
      italic: !!child(font, "i") && child(font, "i")?.getAttribute("val") !== "0",
      numberFormat: formats.get(format) ?? builtinFormats[format],
    };
  });
}

function formatNumber(raw: string, format: string | undefined, date1904: boolean) {
  const number = Number(raw);
  if (!format || !raw || !Number.isFinite(number)) return raw.replace(".", ",");
  const pattern = format.split(";")[0].replace(/\[[^\]]+\]/g, "").trim();
  if (/^[dhmsy\s:./-]+$/i.test(pattern) && /[dhsy]/i.test(pattern)) {
    const hasDate = /[dy]/i.test(pattern);
    const hasTime = /[hs]/i.test(pattern);
    if (!date1904 && hasDate && Math.floor(number) === 60) return "29/02/1900";
    const days = date1904 ? number - 24_107 : number - (number < 60 ? 25_568 : 25_569);
    const date = new Date(Math.round(days * 86_400_000));
    if (Number.isNaN(date.valueOf())) return raw;
    const formatted = [
      hasDate ? date.toLocaleDateString("fr-FR", { timeZone: "UTC" }) : "",
      hasTime ? date.toLocaleTimeString("fr-FR", { timeZone: "UTC", hour: "2-digit", minute: "2-digit",
        second: /s/i.test(pattern) ? "2-digit" : undefined }) : "",
    ];
    return formatted.filter(Boolean).join(" ");
  }
  if (/^00+$/.test(pattern) && Number.isSafeInteger(number)) {
    return `${number < 0 ? "-" : ""}${String(Math.abs(number)).padStart(Math.min(32, pattern.length), "0")}`;
  }
  const decimal = /^(0|#,##0)(?:\.(0{1,12}))?(%)?$/.exec(pattern);
  if (!decimal) return raw.replace(".", ",");
  const digits = decimal[2]?.length ?? 0;
  return number.toLocaleString("fr-FR", {
    useGrouping: decimal[1] !== "0", minimumFractionDigits: digits, maximumFractionDigits: digits,
    style: decimal[3] ? "percent" : "decimal",
  });
}

function cellText(cell: Element, style: CellStyle | undefined, shared: string[], date1904: boolean) {
  const value = child(cell, "v")?.textContent ?? "";
  switch (cell.getAttribute("t")) {
    case "s": return shared[Number(value)] ?? "";
    case "inlineStr": return readText(child(cell, "is"));
    case "b": return value === "1" ? "VRAI" : value === "0" ? "FAUX" : "";
    case "str":
    case "e":
    case "d": return value;
    default: return formatNumber(value, style?.numberFormat, date1904);
  }
}

function readSheet(xml: Document, name: string, styles: CellStyle[], shared: string[], date1904: boolean, remaining: number, csv: boolean) {
  const body = child(xml.documentElement, "sheetData");
  const values = new Map<number, PrintableCell>();
  const hiddenRows = new Set<number>();
  const key = (row: number, column: number) => row * maxColumns + column;
  let firstRow = maxRows + 1, lastRow = 0, firstColumn = maxColumns + 1, lastColumn = 0;
  let uncached = false;
  function extend(row: number, column: number) {
    firstRow = Math.min(row, firstRow);
    lastRow = Math.max(row, lastRow);
    firstColumn = Math.min(column, firstColumn);
    lastColumn = Math.max(column, lastColumn);
  }
  for (const row of children(body, "row")) {
    if (row.getAttribute("hidden") === "1") hiddenRows.add(Number(row.getAttribute("r")));
    for (const cell of children(row, "c")) {
      const { row, column } = reference(cell.getAttribute("r") ?? "");
      const style = styles[Number(cell.getAttribute("s"))];
      const text = cellText(cell, style, shared, date1904);
      const missingValue = !!child(cell, "f") && !text;
      uncached ||= missingValue;
      if (!text && !missingValue) continue;
      values.set(key(row, column), { text, style });
      extend(row, column);
    }
  }
  if (!values.size) return null;
  if (csv) {
    const area = lastRow * lastColumn;
    if (area > remaining) throw new Error("Le classeur dépasse la limite de 100 000 cellules exportables.");
    return {
      area, uncached, sheet: {
        name, widths: [],
        rows: Array.from({ length: lastRow }, (_, row) =>
          Array.from({ length: lastColumn }, (_, column) => values.get(key(row + 1, column + 1)) ?? { text: "" })),
      } satisfies PrintableSheet,
    };
  }
  const merged = all(xml, "mergeCell").flatMap((element) => {
    const [start, end] = (element.getAttribute("ref") ?? "").split(":");
    const top = reference(start), bottom = reference(end ?? start);
    if (!values.has(key(top.row, top.column)) || bottom.column < top.column || bottom.row < top.row) return [];
    extend(bottom.row, bottom.column);
    return [{ top, bottom }];
  });

  const area = (lastRow - firstRow + 1) * (lastColumn - firstColumn + 1);
  if (area > remaining) throw new Error("Le classeur dépasse la limite de 30 000 cellules imprimables.");
  const columns = Array.from({ length: lastColumn - firstColumn + 1 }, (_, index) => firstColumn + index);
  const ranges = all(xml, "col").map((element) => ({
    from: Number(element.getAttribute("min")), to: Number(element.getAttribute("max")),
    width: Number(element.getAttribute("width")) || 12, hidden: element.getAttribute("hidden") === "1",
  }));
  const shown = columns.map((column) => ({ column, range: ranges.find(({ from, to }) => column >= from && column <= to) }))
    .filter(({ range }) => !range?.hidden);
  const rowIds = Array.from({ length: lastRow - firstRow + 1 }, (_, index) => firstRow + index).filter((row) => !hiddenRows.has(row));
  if (!shown.length || !rowIds.length) return null;

  const mergedCells = new Map<number, PrintableCell | null>();
  let mergedArea = 0;
  const visibleRows = new Set(rowIds);
  const visibleColumns = new Set(shown.map(({ column }) => column));
  for (const { top, bottom } of merged) {
    const height = bottom.row - top.row + 1;
    const width = bottom.column - top.column + 1;
    mergedArea += height * width;
    if (mergedArea > area) throw new Error(invalidExcel);
    const spanRows = Array.from({ length: height }, (_, i) => top.row + i).filter((row) => visibleRows.has(row));
    const spanColumns = Array.from({ length: width }, (_, i) => top.column + i).filter((column) => visibleColumns.has(column));
    for (const row of spanRows) for (const column of spanColumns) {
      const id = key(row, column);
      if (mergedCells.has(id)) throw new Error(invalidExcel);
      const first = row === spanRows[0] && column === spanColumns[0];
      mergedCells.set(id, first ? { ...values.get(key(top.row, top.column))!, rows: spanRows.length, columns: spanColumns.length } : null);
    }
  }

  return {
    area, uncached, sheet: {
      name,
      widths: shown.map(({ range }) => Math.max(4, Math.min(60, range?.width ?? 12))),
      rows: rowIds.map((row) => shown.flatMap(({ column }) => {
        const id = key(row, column);
        const merged = mergedCells.get(id);
        return merged === null ? [] : [merged ?? values.get(id) ?? { text: "" }];
      })),
    } satisfies PrintableSheet,
  };
}

export async function readPrintableExcel(file: File, signal: AbortSignal, mode: "print" | "csv" = "print") {
  if (file.size > excelToPdfTool.limits.maxFileBytes) throw new Error("Le classeur dépasse 25 Mo.");
  const entries = await readDocumentZip(new Uint8Array(await file.arrayBuffer()), signal, {
    invalid: invalidExcel, tooLarge: "Le classeur est trop volumineux une fois décompressé.",
  }, (name) => name === "[Content_Types].xml" || name.startsWith("xl/") && name.endsWith(".xml") || name === "xl/_rels/workbook.xml.rels");
  const types = readXml(entries["[Content_Types].xml"]);
  if (!all(types, "Override").some((part) => part.getAttribute("PartName") === `/${workbookPath}`
    && part.getAttribute("ContentType") === workbookType)) throw new Error(invalidExcel);
  const workbook = readXml(entries[workbookPath]);
  const relations = new Map(all(readXml(entries["xl/_rels/workbook.xml.rels"]), "Relationship").flatMap((relation) => {
    const target = relation.getAttribute("Target") ?? "";
    if (relation.getAttribute("TargetMode") === "External") return [];
    const path = target.startsWith("/") ? resolveBookPath("", target.slice(1)) : resolveBookPath(workbookPath, target);
    return path?.startsWith("xl/") ? [[relation.getAttribute("Id"), { path, kind: relation.getAttribute("Type") ?? "" }] as const] : [];
  }));
  const findPart = (suffix: string) => [...relations.values()].find(({ kind }) => kind.endsWith(`/${suffix}`))?.path;
  const stylesPath = findPart("styles");
  const sharedPath = findPart("sharedStrings");
  const styles = stylesPath ? readStyles(readXml(entries[stylesPath])) : [];
  const shared = sharedPath ? all(readXml(entries[sharedPath]), "si").map(readText) : [];
  const flags = all(workbook, "workbookPr")[0];
  const date1904 = flags?.getAttribute("date1904") === "1" || flags?.getAttribute("date1904") === "true";
  const sheets: PrintableSheet[] = [];
  let remaining = mode === "csv" ? 100_000 : maxCells;
  let uncached = false;
  for (const sheet of all(workbook, "sheet")) {
    signal.throwIfAborted();
    if (sheet.getAttribute("state") === "hidden" || sheet.getAttribute("state") === "veryHidden") continue;
    const id = Array.from(sheet.attributes).find((attribute) => attribute.localName === "id")?.value;
    const relation = relations.get(id ?? "");
    if (!relation?.kind.endsWith("/worksheet")) continue;
    const result = readSheet(readXml(entries[relation.path]), sheet.getAttribute("name") ?? "Feuille", styles, shared, date1904, remaining, mode === "csv");
    if (!result) continue;
    remaining -= result.area;
    uncached ||= result.uncached;
    sheets.push(result.sheet);
  }
  if (!sheets.length) throw new Error(mode === "csv"
    ? "Le classeur ne contient aucune donnée dans ses feuilles visibles."
    : "Le classeur ne contient aucune feuille visible avec des cellules à imprimer.");
  return { sheets, uncached };
}
