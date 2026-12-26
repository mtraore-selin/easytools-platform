import type { WordLine, WordRun } from "./word-layout";

interface WordTableRow {
  readonly line: WordLine;
  readonly cells: readonly (readonly WordRun[])[];
}

export function detectWordTable(lines: readonly WordLine[], start: number, pageWidth: number) {
  const first = lines[start];
  if (first.tabs.length < 2) return null;
  const rows: WordTableRow[] = [];
  for (let index = start; index < lines.length; index++) {
    const line = lines[index];
    if (line.tabs.length !== first.tabs.length || Math.abs(line.x - first.x) > 5
      || line.tabs.some((position, column) => Math.abs(position - first.tabs[column]) > 40)
      || (index > start && line.before > 22)) break;
    const cells: WordRun[][] = [[]];
    for (const run of line.runs) {
      if (run.text === "\t") cells.push([]);
      else cells[cells.length - 1].push(run);
    }
    if (cells.length !== first.tabs.length + 1 || cells.some((cell) => !cell.length)) break;
    rows.push({ line, cells });
  }
  if (rows.length < 3) return null;
  const left = Math.max(0, first.x - 6);
  const right = Math.min(pageWidth, Math.max(...rows.map(({ line }) => line.right)) + 6);
  const columns = [left, ...first.tabs.map((_, column) => Math.min(...rows.map(({ line }) => line.tabs[column])) - 6), right];
  const widths = columns.slice(1).map((edge, index) => Math.round((edge - columns[index]) * 20));
  if (widths.some((width) => width < 360)) return null;
  return { left: Math.round(left * 20), widths, rows };
}
