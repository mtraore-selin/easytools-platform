import { afterEach, expect, it, vi } from "vitest";
import { strToU8 } from "fflate";
import { sampleEpub } from "../../../tests/fixtures/epub";
import { preparePrintableEpub } from "./printable-epub";
import { readEpub, resolveBookPath } from "./read-epub";

const signal = new AbortController().signal;
const file = (bytes: Uint8Array) => new File([new Uint8Array(bytes)], "balade.epub");

afterEach(() => vi.restoreAllMocks());

it("reconstruit l’ordre des chapitres et copie uniquement le contenu imprimable", async () => {
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=="), (char) => char.charCodeAt(0));
  const decode = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(HTMLImageElement.prototype, "decode", { configurable: true, value: decode });
  try {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const book = await preparePrintableEpub(file(sampleEpub({ extraFiles: { "Livre/illustrations/local.png": png } })), signal);
    expect(book).toMatchObject({ title: "Une balade à Lyon", author: "Camille Martin", language: "fr", omittedImages: 1 });
    expect(Array.from(book.content.querySelectorAll("h1"), (heading) => heading.textContent)).toEqual(["Le départ", "Le retour"]);
    expect(book.content.querySelector("em")?.textContent).toBe("la Saône");
    expect(book.content.querySelector("script")).toBeNull();
    expect(book.content.textContent).not.toContain("Contenu ignoré");
    const images = book.content.querySelectorAll("img");
    expect(images).toHaveLength(1);
    expect(images[0].src).toBe("blob:easytools-test");
    expect(images[0].alt).toBe("Illustration locale");
    expect(decode).toHaveBeenCalledOnce();
    book.release();
    expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
  } finally {
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

it("refuse les chapitres protégés, la mise en page fixe et les fichiers illisibles", async () => {
  await expect(readEpub(file(sampleEpub({ encrypted: true })), signal)).rejects.toThrow("chapitres protégés");
  await expect(readEpub(file(sampleEpub({ layout: "pre-paginated" })), signal)).rejects.toThrow("mise en page fixe");
  await expect(readEpub(file(sampleEpub({ extraFiles: { "Livre/chapitres/suite.xhtml": strToU8("<html>") } })), signal))
    .rejects.toThrow("Impossible de lire cet EPUB");
  await expect(readEpub(file(Uint8Array.of(1, 2, 3)), signal)).rejects.toThrow("Impossible de lire cet EPUB");
});

it.each(["https://example.invalid/page", "//example.invalid/page", "../../sortie.xhtml", "%zz", "%2Fchapitre.xhtml"])(
  "refuse la référence hors du livre %s",
  (href) => expect(resolveBookPath("Livre/chapter.xhtml", href)).toBeNull(),
);
