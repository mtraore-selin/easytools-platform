import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { createMarkdownWordDocument } from "./markdown-word-document";

it("reconstruit les titres, le texte enrichi, le code et les cellules dans le DOCX", async () => {
  const file = createMarkdownWordDocument([
    "# Révision & méthodes",
    "",
    "**Chaque choix** suit *une méthode*.",
    "",
    "4. Premier point",
    "5. Second point",
    "",
    "| Mesure | Valeur |",
    "| --- | --- |",
    "| Volume | 12 mL |",
    "",
    "~~~js",
    "if (x < 2) {",
    "  x += 1;",
    "}",
    "~~~",
    "",
    "![Courbe](https://example.invalid/graph.png)",
  ].join("\n"));
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const xml = strFromU8(files["word/document.xml"]);
  expect(file.type).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  expect(xml).toContain('<w:pStyle w:val="Heading1"/>');
  expect(xml).toContain("Révision &amp; méthodes");
  expect(xml).toMatch(/<w:b\/>[^]*Chaque choix.*<w:i\/>[^]*une méthode/s);
  expect(xml).toContain(">4. </w:t>");
  expect(xml).toMatch(/<w:tbl>.*<w:tc>.*Volume.*<w:tc>.*12 mL.*<\/w:tbl>/s);
  expect(xml).toMatch(/Courier New.*if \(x &lt; 2\).*<w:br\/>.*>  x \+= 1;/s);
  expect(xml).toContain("[Courbe]");
  expect(xml).not.toContain("example.invalid");
  expect(files["word/styles.xml"]).toBeDefined();
  expect(() => createMarkdownWordDocument("[commentaire]: https://example.invalid")).toThrow("Aucun contenu");
});
