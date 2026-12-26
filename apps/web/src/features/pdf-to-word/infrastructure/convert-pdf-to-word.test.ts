import { strFromU8, unzipSync } from "fflate";
import { beforeEach, expect, it, vi } from "vitest";
import { convertPdfToWord } from "./convert-pdf-to-word";
import { extractStyledPdf } from "./extract-styled-pdf";
import { cleanWordText } from "./word-document";
import { layoutWordPage } from "./word-layout";

vi.mock("./extract-styled-pdf", () => ({ extractStyledPdf: vi.fn() }));
const extract = vi.mocked(extractStyledPdf);
const file = new File(["%PDF-"], "notes.pdf");
const page = (...lines: string[]) => layoutWordPage(595, 842, lines.map((text, index) => ({
  text: cleanWordText(text), font: "Arial", size: 12, x: 42, y: 80 + index * 15, right: 240,
  bold: index === 0, color: index === 0 ? "107C70" : undefined,
})));

beforeEach(() => vi.resetAllMocks());

it("échappe le texte XML, préserve les tabulations et conserve les pages de texte dans l’ordre", async () => {
  extract.mockResolvedValue({ pages: [page("Révision & <résumé>\tété\u0001", "Une ligne 📚"), page("Fin")], totalPages: 4 });
  const output = await convertPdfToWord(file, new AbortController().signal, vi.fn());
  expect(output).toMatchObject({
    preview: "Révision & <résumé>\tété\nUne ligne 📚\n\nFin", previewTruncated: false, pagesWithText: 2, totalPages: 4,
  });
  expect(output.blob?.type).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const files = unzipSync(new Uint8Array(await output.blob!.arrayBuffer()));
  const word = new DOMParser().parseFromString(strFromU8(files["word/document.xml"]), "application/xml");
  expect(word.querySelector("parsererror")).toBeNull();
  const namespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  expect(Array.from(word.getElementsByTagNameNS(namespace, "t"), (element) => element.textContent))
    .toEqual(["Révision & <résumé>", "été", "Une ligne 📚", "Fin"]);
  expect(word.getElementsByTagNameNS(namespace, "tab")).toHaveLength(1);
  expect(word.getElementsByTagNameNS(namespace, "sectPr")).toHaveLength(2);
  expect(word.getElementsByTagNameNS(namespace, "b")).toHaveLength(2);
  expect(word.getElementsByTagNameNS(namespace, "color")[0].getAttribute("w:val")).toBe("107C70");
  expect(strFromU8(files["_rels/.rels"])).toContain('Target="word/document.xml"');
  expect(strFromU8(files["[Content_Types].xml"])).toContain('PartName="/word/document.xml"');
});

it("limite l’aperçu sans raccourcir le texte exporté", async () => {
  const text = "à".repeat(5_001) + " fin";
  extract.mockResolvedValue({ pages: [page(text)], totalPages: 1 });
  const output = await convertPdfToWord(file, new AbortController().signal, vi.fn());
  expect(output.preview).toHaveLength(5_000);
  expect(output.previewTruncated).toBe(true);
  const files = unzipSync(new Uint8Array(await output.blob!.arrayBuffer()));
  expect(strFromU8(files["word/document.xml"])).toContain(text);
});

it("ne prépare aucun fichier pour un PDF sans texte", async () => {
  extract.mockResolvedValue({ pages: [], totalPages: 2 });
  await expect(convertPdfToWord(file, new AbortController().signal, vi.fn())).resolves.toEqual({
    blob: null, preview: "", previewTruncated: false, pagesWithText: 0, totalPages: 2,
  });
});

it("reconstruit en tableau Word une grille régulière séparée par de grands espaces PDF", async () => {
  const rows = [
    ["État", "Inclus", "Terme"],
    ["Aqueux", "Oui", "Concentration"],
    ["Solide", "Non", "Facteur"],
  ];
  const fragments = rows.flatMap((cells, row) => cells.flatMap((text, column) => {
    const x = 42 + column * 120;
    const y = 80 + row * 22;
    const run = { text, font: "Arial", size: 10, x, y, right: x + 40, shading: row ? undefined : "107C70" };
    return column < cells.length - 1 ? [run, { ...run, text: " ", x: x + 40, right: x + 120 }] : [run];
  }));
  extract.mockResolvedValue({ pages: [layoutWordPage(595, 842, fragments)], totalPages: 1 });
  const output = await convertPdfToWord(file, new AbortController().signal, vi.fn());
  const files = unzipSync(new Uint8Array(await output.blob!.arrayBuffer()));
  const document = new DOMParser().parseFromString(strFromU8(files["word/document.xml"]), "application/xml");
  const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  expect(document.getElementsByTagNameNS(ns, "tbl")).toHaveLength(1);
  expect(document.getElementsByTagNameNS(ns, "tr")).toHaveLength(3);
  expect(Array.from(document.getElementsByTagNameNS(ns, "tc"), ({ textContent }) => textContent?.trim())).toEqual(rows.flat());
  expect(document.getElementsByTagNameNS(ns, "tcPr")[0].getElementsByTagNameNS(ns, "shd")[0].getAttribute("w:fill"))
    .toBe("107C70");
});
