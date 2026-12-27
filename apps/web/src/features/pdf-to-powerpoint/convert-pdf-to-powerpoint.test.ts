import { strFromU8, unzipSync } from "fflate";
import { afterEach, expect, it, vi } from "vitest";
import { extractStyledPdf } from "../pdf-to-word/infrastructure/extract-styled-pdf";
import { layoutWordPage } from "../pdf-to-word/infrastructure/word-layout";
import { openPdfPreview } from "../sign-pdf/infrastructure/pdf-preview";
import { convertPdfToPowerPoint } from "./convert-pdf-to-powerpoint";
import { fitPdfPage } from "./slide-layout";

vi.mock("../pdf-to-word/infrastructure/extract-styled-pdf", () => ({ extractStyledPdf: vi.fn() }));
vi.mock("../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const pdf = new File(["%PDF-"], "présentation.pdf", { type: "application/pdf" });

it("conserve les pages vides et place les colonnes dans des zones de texte modifiables", async () => {
  const title = { text: "École & bibliothèque", font: 'Nom "Sans" & Co', size: 20, bold: true, x: 40, y: 120, right: 245 };
  const page = layoutWordPage(600, 800, [
    title,
    { ...title, text: "Total", x: 350, right: 400, color: "126B60", shading: "EEEEEE" },
  ]);
  vi.mocked(extractStyledPdf).mockResolvedValue({ pages: [page], pageNumbers: [2], totalPages: 3 });
  const result = await convertPdfToPowerPoint(pdf, "text", new AbortController().signal, vi.fn());
  expect(result.slides.map(({ kind }) => kind)).toEqual(["blank", "text", "blank"]);
  const positioned = result.slides[1];
  expect(positioned.kind === "text" && positioned.boxes.map(({ runs }) => runs.map(({ text }) => text))).toEqual([["École & bibliothèque"], ["Total"]]);
  const parts = unzipSync(new Uint8Array(await result.blob!.arrayBuffer()));
  const slide = strFromU8(parts["ppt/slides/slide2.xml"]);
  const document = new DOMParser().parseFromString(slide, "application/xml");
  expect(document.documentElement.localName).toBe("sld");
  expect(slide).toContain("typeface=\"Nom &quot;Sans&quot; &amp; Co\"");
  expect(slide).toContain("<a:t>École &amp; bibliothèque</a:t>");
  expect(slide).toContain("<a:t>Total</a:t>");
  expect(Object.keys(parts).filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path))).toHaveLength(3);
  expect(slide).not.toContain("<p:pic>");
});

it("signale un PDF sans texte et ne génère pas de présentation vide", async () => {
  vi.mocked(extractStyledPdf).mockResolvedValue({ pages: [], pageNumbers: [], totalPages: 2 });
  await expect(convertPdfToPowerPoint(pdf, "text", new AbortController().signal, vi.fn()))
    .resolves.toEqual({ blob: null, slides: [] });
});

it("intègre une image de page avec ses proportions et ferme le lecteur PDF", async () => {
  const close = vi.fn();
  const render = vi.fn().mockResolvedValue({ width: 400, height: 800, convertToPdfPoint: vi.fn() });
  vi.mocked(openPdfPreview).mockResolvedValue({ pageCount: 1, close, render });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
    callback(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }));
  });
  const result = await convertPdfToPowerPoint(pdf, "visual", new AbortController().signal, vi.fn());
  expect(result.slides[0]).toMatchObject({ kind: "image", page: fitPdfPage(400, 800).page });
  const parts = unzipSync(new Uint8Array(await result.blob!.arrayBuffer()));
  expect(strFromU8(parts["ppt/slides/slide1.xml"])).toContain('descr="Page 1 du PDF"');
  expect(close).toHaveBeenCalledOnce();
});
