import { expect, it } from "vitest";
import { parseCsv, readCsvSource } from "./read-csv";

it("détecte le point-virgule et préserve les champs, les guillemets et les lignes vides", () => {
  const parsed = parseCsv('Référence;Note;Prix\n00127;"Deux lignes\navec ""guillemets""";12,5\n\n00128;Suite;\n');
  expect(parsed).toEqual({ delimiter: ";", columns: 3, rows: [
    ["Référence", "Note", "Prix"],
    ["00127", 'Deux lignes\navec "guillemets"', "12,5"],
    [""],
    ["00128", "Suite", ""],
  ] });
  expect(parseCsv("A\tB\nC\tD", "\t").rows).toEqual([["A", "B"], ["C", "D"]]);
  expect(parseCsv("A;B\n\n1;12,5\n").rows).toEqual([["A", "B"], [""], ["1", "12,5"]]);
  expect(parseCsv("Référence\n00127\n").rows).toEqual([["Référence"], ["00127"]]);
  expect(() => parseCsv('A;B\n1;"guillemet ouvert', ";")).toThrow("guillemets");
  expect(() => parseCsv("\n\n")).toThrow("aucune donnée");
  expect(() => parseCsv("x".repeat(32_768))).toThrow("longueur maximale");
});

it("lit un fichier Windows-1252 et normalise ses retours de ligne", async () => {
  const bytes = Uint8Array.of(0x43, 0x61, 0x66, 0xe9, 0x0d, 0x0a);
  const file = new File([bytes], "produits.csv");
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.buffer });
  expect(await readCsvSource(file)).toBe("Café\n");
  await expect(readCsvSource(new File([], "produits.xlsx"))).rejects.toThrow("CSV ou TSV");
});
