import { strFromU8, strToU8, unzipSync } from "fflate";
import { afterEach, expect, it, vi } from "vitest";
import { sampleEpub } from "../../../tests/fixtures/epub";
import { preparePrintableEpub } from "../epub-to-pdf/printable-epub";
import { createEpubPresentation } from "./epub-presentation";

afterEach(() => vi.restoreAllMocks());

it("répartit un chapitre long sur plusieurs diapositives en gardant la fin du texte", async () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    measureText: (text: string) => ({ width: text.length * 22 }),
  } as CanvasRenderingContext2D);
  const paragraphs = Array.from({ length: 14 }, (_, index) => `<p>Paragraphe ${index + 1}.</p>`).join("");
  const file = new File([new Uint8Array(sampleEpub({
    extraFiles: {
      "Livre/chapitres/suite.xhtml": strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body>
        <h1>Le retour</h1>${paragraphs}<p>Dernière phrase &amp; fin.</p>
      </body></html>`),
    },
  }))], "balade.epub");
  const signal = new AbortController().signal;
  const book = await preparePrintableEpub(file, signal);
  try {
    const { file: pptx, slides } = await createEpubPresentation(book, signal);
    expect(slides.map((slide) => slide.title)).toEqual(["Une balade à Lyon", "Le départ", "Le retour", "Le retour"]);
    const parts = unzipSync(new Uint8Array(await pptx.arrayBuffer()));
    const slide3 = strFromU8(parts["ppt/slides/slide3.xml"]);
    const slide4 = strFromU8(parts["ppt/slides/slide4.xml"]);
    expect(slide3).toContain("<a:t>Paragraphe 12.</a:t>");
    expect(slide4).toContain("<a:t>Paragraphe 13.</a:t>");
    expect(slide4).toContain("<a:t>Dernière phrase &amp; fin.</a:t>");
    expect(new DOMParser().parseFromString(slide4, "application/xml").documentElement.localName).toBe("sld");
  } finally {
    book.release();
  }
});
