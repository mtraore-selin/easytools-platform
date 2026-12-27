import { strFromU8, strToU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { sampleEpub } from "../../../tests/fixtures/epub";
import { preparePrintableEpub } from "../epub-to-pdf/printable-epub";
import { wordNamespace } from "../word-shared/word-package";
import { createEpubWordDocument } from "./epub-word-document";

it("crée des titres Word, des emphases et un tableau éditable à partir des chapitres", async () => {
  const file = new File([new Uint8Array(sampleEpub({
    extraFiles: {
      "Livre/chapitres/suite.xhtml": strToU8(`<html xmlns="http://www.w3.org/1999/xhtml"><body>
        <h2>Retour &amp; suite</h2><ol><li><p>Première étape</p><ul><li>Rive gauche</li></ul></li><li>Deuxième étape</li></ol>
        <table><tr><th>Lieu</th><th>Étape</th></tr><tr><td>Lyon</td><td>Fin</td></tr></table>
        <pre>ligne 1
ligne 2</pre><p>H<sub>2</sub>O</p>
        </body></html>`),
    },
  }))], "balade.epub");
  const signal = new AbortController().signal;
  const book = await preparePrintableEpub(file, signal);
  try {
    const word = await createEpubWordDocument(book, signal);
    const parts = unzipSync(new Uint8Array(await word.arrayBuffer()));
    const document = new DOMParser().parseFromString(strFromU8(parts["word/document.xml"]), "application/xml");
    const nodes = (name: string) => Array.from(document.getElementsByTagNameNS(wordNamespace, name));
    const styles = nodes("pStyle").map((element) => element.getAttribute("w:val"));
    expect(styles).toEqual(["Title", "Heading1", "Heading2"]);
    expect(nodes("i").map((italic) => italic.parentElement?.parentElement?.textContent?.trim())).toEqual(["Camille Martin", "la Saône"]);
    expect(nodes("vertAlign")[0].getAttribute("w:val")).toBe("subscript");
    expect(nodes("tc").map((cell) => cell.textContent?.trim())).toEqual(["Lieu", "Étape", "Lyon", "Fin"]);
    expect(nodes("t").map((node) => node.textContent)).toEqual(expect.arrayContaining(["1. ", "2. ", "• ", "Rive gauche", "ligne 1", "ligne 2"]));
    expect(strFromU8(parts["word/styles.xml"])).toContain('w:styleId="Heading1"');
    expect(document.documentElement.textContent).not.toContain("Contenu ignoré");
  } finally {
    book.release();
  }
});
