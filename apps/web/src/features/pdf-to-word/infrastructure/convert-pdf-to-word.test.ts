import { strFromU8, unzipSync } from "fflate";
import { beforeEach, expect, it, vi } from "vitest";
import { convertPdfToWord } from "./convert-pdf-to-word";
import { extractStyledPdf } from "./extract-styled-pdf";
import { cleanWordText } from "../../word-shared/word-package";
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
  extract.mockResolvedValue({ pages: [page("Révision & <résumé>\tété\u0001", "Une ligne 📚"), page("Fin")], pageNumbers: [1, 4], totalPages: 4 });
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
  expect(word.getElementsByTagNameNS(namespace, "pageBreakBefore")).toHaveLength(1);
  expect(word.getElementsByTagNameNS(namespace, "b")).toHaveLength(2);
  expect(word.getElementsByTagNameNS(namespace, "color")[0].getAttribute("w:val")).toBe("107C70");
  expect(strFromU8(files["_rels/.rels"])).toContain('Target="word/document.xml"');
  expect(strFromU8(files["[Content_Types].xml"])).toContain('PartName="/word/document.xml"');
});

it("limite l’aperçu sans raccourcir le texte exporté", async () => {
  const text = "à".repeat(5_001) + " fin";
  extract.mockResolvedValue({ pages: [page(text)], pageNumbers: [1], totalPages: 1 });
  const output = await convertPdfToWord(file, new AbortController().signal, vi.fn());
  expect(output.preview).toHaveLength(5_000);
  expect(output.previewTruncated).toBe(true);
  const files = unzipSync(new Uint8Array(await output.blob!.arrayBuffer()));
  expect(strFromU8(files["word/document.xml"])).toContain(text);
});

it("ne prépare aucun fichier pour un PDF sans texte", async () => {
  extract.mockResolvedValue({ pages: [], pageNumbers: [], totalPages: 2 });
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
  extract.mockResolvedValue({ pages: [layoutWordPage(595, 842, fragments)], pageNumbers: [1], totalPages: 1 });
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

it("replace le pied de page et réunit les titres et en-têtes multilignes", async () => {
  const run = (text: string, x: number, y: number, size = 9, shading?: string) =>
    ({ text, x, y, size, right: x + 36, font: "Arial", bold: size >= 16, shading });
  const fragments = [
    run("Pied de page", 449, 805),
    run("Titre première ligne", 62, 73, 16),
    run("Titre deuxième ligne", 62, 95, 16),
    run("Ion", 72, 438, 8.5, "E4F0F5"),
    run("Conductivité molaire", 369, 432, 8.5, "E4F0F5"),
    run("à 25 °C", 369, 445, 8.5, "E4F0F5"),
    ...["H₃O⁺", "HO⁻", "Cl⁻", "Na⁺"].flatMap((ion, index) => {
      const y = 472 + index * 27;
      return [run(ion, 72, y, 8.5), run("Valeur", 369, y, 8.5)];
    }),
  ];
  const formatted = layoutWordPage(595, 842, fragments);
  expect(formatted.top).toBe(57);
  expect(formatted.lines.at(-1)?.runs[0].text).toBe("Pied de page");
  extract.mockResolvedValue({ pages: [formatted], pageNumbers: [1], totalPages: 1 });
  const output = await convertPdfToWord(file, new AbortController().signal, vi.fn());
  const files = unzipSync(new Uint8Array(await output.blob!.arrayBuffer()));
  const xml = strFromU8(files["word/document.xml"]);
  expect(xml).toMatch(/<w:keepNext\/>.*Titre première ligne.*Titre deuxième ligne.*Pied de page/s);
  const word = new DOMParser().parseFromString(xml, "application/xml");
  const ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  expect(word.getElementsByTagNameNS(ns, "tbl")).toHaveLength(1);
  const rows = word.getElementsByTagNameNS(ns, "tr");
  expect(rows).toHaveLength(5);
  const cells = rows[0].getElementsByTagNameNS(ns, "tc");
  expect(cells).toHaveLength(2);
  expect(cells[0].textContent?.trim()).toBe("Ion");
  expect(cells[1].getElementsByTagNameNS(ns, "br")).toHaveLength(1);
});
