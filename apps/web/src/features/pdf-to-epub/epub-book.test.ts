import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { readEpub } from "../epub-to-pdf/read-epub";
import { createEpubBook, epubParagraphs } from "./epub-book";

it("construit un EPUB lisible avec un sommaire et les numéros des pages d’origine", async () => {
  const blob = createEpubBook("École & bibliothèque <Lyon>", [
    { number: 1, text: "Première page\navec deux lignes.\n\nAutre paragraphe." },
    { number: 3, text: "Dernière page < & > 🐝" },
  ]);
  const bytes = await blob.arrayBuffer();
  const header = new DataView(bytes);
  expect(blob.type).toBe("application/epub+zip");
  expect(header.getUint32(0, true)).toBe(0x04034b50);
  expect(header.getUint16(8, true)).toBe(0);
  expect(header.getUint16(28, true)).toBe(0);
  expect(strFromU8(new Uint8Array(bytes, 30, header.getUint16(26, true)))).toBe("mimetype");

  const parts = unzipSync(new Uint8Array(bytes));
  const nav = strFromU8(parts["EPUB/nav.xhtml"]);
  expect(nav).toContain('epub:type="toc"');
  expect(nav).toMatch(/page-1\.xhtml.*Page 1.*page-3\.xhtml.*Page 3/s);
  expect(strFromU8(parts["EPUB/book.opf"])).toContain('<meta property="dcterms:modified">');
  expect(strFromU8(parts["EPUB/page-3.xhtml"])).toContain("Dernière page &lt; &amp; &gt; 🐝");

  const book = await readEpub(new File([blob], "lecture.epub"), new AbortController().signal);
  expect(book.title).toBe("École & bibliothèque <Lyon>");
  expect(book.chapters.map(({ path }) => path)).toEqual(["EPUB/page-1.xhtml", "EPUB/page-3.xhtml"]);
  expect(book.chapters[0].body.querySelector("p")?.textContent).toBe("Première page avec deux lignes.");
});

it("regroupe les lignes courantes et conserve les entrées de liste", () => {
  expect(epubParagraphs("Intro\r\nécra\u00ad\r\n    n\u0001\n• Première idée\n• Seconde idée")).toEqual([
    "Intro écran", "• Première idée", "• Seconde idée",
  ]);
  expect(() => createEpubBook("", [{ number: 2, text: " \n" }])).toThrow("Aucun texte sélectionnable");
});
