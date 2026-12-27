import type { WordLine, WordRun } from "./word-layout";

interface WordTableRow {
  readonly line: WordLine;
  readonly cells: readonly (readonly WordRun[])[];
}

function readRows(lines: readonly WordLine[], start: number, forSpreadsheet: boolean) {
  const first = lines[start];
  if (!first?.tabs.length) return [];
  const tolerance = first.tabs.length === 1 ? 12 : 40;
  const rows: WordTableRow[] = [];
  for (let index = start; index < lines.length; index++) {
    const line = lines[index];
    if (line.tabs.length !== first.tabs.length
      || (Math.abs(line.x - first.x) > 5 && (!forSpreadsheet || Math.abs(line.columnEnds[0] - first.columnEnds[0]) > 7))
      || line.tabs.some((position, column) => Math.abs(position - first.tabs[column]) > (forSpreadsheet ? 40 : tolerance)
        && (!forSpreadsheet || Math.abs(line.columnEnds[column + 1] - first.columnEnds[column + 1]) > 8))
      || (index > start && line.before > 22)) break;
    const cells: WordRun[][] = [[]];
    for (const run of line.runs) {
      if (run.text === "\t") cells.push([]);
      else cells[cells.length - 1].push(run);
    }
    if (cells.length !== first.tabs.length + 1 || cells.some((cell) => !cell.length)) break;
    rows.push({ line, cells });
  }
  return rows;
}

function readWrappedHeader(lines: readonly WordLine[], firstRow: WordLine): WordTableRow | null {
  const cells: WordRun[][] = Array.from({ length: 1 + firstRow.tabs.length }, () => []);
  const columns = [firstRow.x, ...firstRow.tabs];
  for (const line of lines) {
    const column = columns.findIndex((x) => Math.abs(line.x - x) <= 7);
    if (column < 0 || line.tabs.length || firstRow.baseline - line.baseline > 48 || !line.runs.some(({ shading }) => shading)) return null;
    if (cells[column].length) cells[column].push({ ...line.runs[0], text: "\n" });
    cells[column].push(...line.runs);
  }
  if (cells.some((cell) => !cell.length)) return null;
  return {
    line: { ...lines[0], right: lines.reduce((edge, line) => Math.max(edge, line.right), 0) },
    cells,
  };
}

export function detectWordTable(lines: readonly WordLine[], start: number, pageWidth: number, forSpreadsheet = false) {
  let firstRow = start;
  // A shaded header can span several PDF baselines, with each column drawn independently.
  while (firstRow - start < 4 && lines[firstRow] && !lines[firstRow].tabs.length
    && lines[firstRow].runs.some(({ shading }) => shading)) firstRow++;
  const rows = readRows(lines, firstRow, forSpreadsheet);
  if (rows.length < (forSpreadsheet ? 2 : 3)) return null;
  const first = rows[0].line;
  const header = firstRow === start ? null : readWrappedHeader(lines.slice(start, firstRow), first);
  if (firstRow !== start && !header) return null;
  const left = Math.max(0, first.x - 6);
  const right = Math.min(pageWidth, rows.reduce((edge, { line }) => Math.max(edge, line.right), header?.line.right ?? 0) + 6);
  const columns = [left, ...first.tabs.map((position, column) =>
    rows.reduce((edge, { line }) => Math.min(edge, line.tabs[column]), position) - 6), right];
  const widths = columns.slice(1).map((edge, index) => Math.round((edge - columns[index]) * 20));
  if (widths.some((width) => width < 360)) return null;
  return {
    left: Math.round(left * 20), widths, rows: header ? [header, ...rows] : rows,
    consumedLines: firstRow - start + rows.length,
  };
}
