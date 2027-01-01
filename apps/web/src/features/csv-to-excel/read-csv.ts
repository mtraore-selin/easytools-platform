import { csvToExcelTool } from "@easytools/tool-manifest";
import Papa from "papaparse";

export const csvSeparators = [
  { value: ";", label: "Point-virgule (;)" },
  { value: ",", label: "Virgule (,)" },
  { value: "\t", label: "Tabulation" },
  { value: "|", label: "Barre verticale (|)" },
] as const;

const maxRows = 20_000;
const maxColumns = 256;
const maxCells = 100_000;

export async function readCsvSource(file: File): Promise<string> {
  if (!/\.(?:csv|tsv)$/i.test(file.name)) throw new Error("Choisissez un fichier CSV ou TSV.");
  if (file.size > csvToExcelTool.limits.maxFileBytes) throw new Error("Le fichier dépasse 2 Mo.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const utf16 = bytes[0] === 255 && bytes[1] === 254 ? "utf-16le"
    : bytes[0] === 254 && bytes[1] === 255 ? "utf-16be" : undefined;
  let source: string;
  try {
    source = new TextDecoder(utf16 ?? "utf-8", { fatal: true }).decode(bytes);
  } catch {
    if (utf16) throw new Error("Impossible de lire ce fichier UTF-16.");
    source = new TextDecoder("windows-1252").decode(bytes);
  }
  if (source.includes("\0")) throw new Error("Impossible de lire ce fichier. Vérifiez qu’il s’agit d’un CSV ou TSV.");
  return source.replace(/\r\n?/g, "\n");
}

export function parseCsv(source: string, separator = "") {
  const rows: string[][] = [];
  const delimiter = separator || Papa.parse<string[]>(source, {
    newline: "\n",
    preview: 10,
    skipEmptyLines: true,
    delimitersToGuess: csvSeparators.map(({ value }) => value),
  }).meta.delimiter;
  let columns = 0;
  let cells = 0;
  let error = "";
  Papa.parse<string[]>(source, {
    delimiter,
    newline: "\n",
    step(result, parser) {
      const row = result.data;
      if (result.errors.length) {
        error = `Ligne ${rows.length + 1} du tableau illisible. Vérifiez le séparateur et les guillemets.`;
      } else if (row.length > maxColumns || cells + row.length > maxCells + 1 || rows.length > maxRows) {
        error = "Le tableau dépasse 20 000 lignes, 256 colonnes ou 100 000 cellules.";
      } else if (row.some((cell) => cell.length > 32_767)) {
        error = "Une cellule dépasse la longueur maximale prise en charge par Excel.";
      }
      if (error) {
        parser.abort();
        return;
      }
      cells += row.length;
      columns = Math.max(columns, row.length);
      rows.push(row);
    },
  });
  if (error) throw new Error(error);
  const last = rows.at(-1);
  if (source.endsWith("\n") && last?.length === 1 && last[0] === "") {
    rows.pop();
    cells--;
  }
  if (rows.length > maxRows || cells > maxCells) throw new Error("Le tableau dépasse 20 000 lignes ou 100 000 cellules.");
  if (!rows.some((row) => row.some(Boolean))) throw new Error("Ce fichier ne contient aucune donnée.");
  return { rows, columns, delimiter };
}
