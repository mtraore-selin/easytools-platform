import { strFromU8, unzipSync } from "fflate";
import { beforeEach, expect, it, vi } from "vitest";
import { extractPdfTextPages } from "../../extract-pdf-text/infrastructure/extract-pdf-text";
import { convertPdfToWord } from "./convert-pdf-to-word";

vi.mock("../../extract-pdf-text/infrastructure/extract-pdf-text", () => ({ extractPdfTextPages: vi.fn() }));
const extract = vi.mocked(extractPdfTextPages);
const file = new File(["%PDF-"], "notes.pdf");

beforeEach(() => vi.resetAllMocks());

it("échappe le texte XML, préserve les tabulations et conserve les pages de texte dans l’ordre", async () => {
  extract.mockResolvedValue({ pages: ["Révision & <résumé>\tété\nUne ligne 📚", "\u0001", "Fin"], totalPages: 4 });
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
  expect(word.getElementsByTagNameNS(namespace, "pageBreakBefore")).toHaveLength(1);
  expect(strFromU8(files["_rels/.rels"])).toContain('Target="word/document.xml"');
  expect(strFromU8(files["[Content_Types].xml"])).toContain('PartName="/word/document.xml"');
});

it("limite l’aperçu sans raccourcir le texte exporté", async () => {
  const text = "à".repeat(5_001) + " fin";
  extract.mockResolvedValue({ pages: [text], totalPages: 1 });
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
