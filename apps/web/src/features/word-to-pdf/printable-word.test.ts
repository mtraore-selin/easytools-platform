import { afterEach, expect, it, vi } from "vitest";
import { sampleWord } from "../../../tests/fixtures/word";
import { renderPrintableWord, wordFrameHtml } from "./printable-word";

afterEach(() => vi.restoreAllMocks());

function frameDocument() {
  const frame = new DOMParser().parseFromString(wordFrameHtml, "text/html");
  Object.defineProperty(frame, "fonts", { value: { ready: Promise.resolve() } });
  return frame;
}

it("affiche les styles et les tableaux dans le document dédié et prépare les tailles de papier", async () => {
  const doc = frameDocument();
  await renderPrintableWord(new File([new Uint8Array(sampleWord())], "lecture.docx"), doc, new AbortController().signal);
  expect(doc.querySelectorAll("section.print-word")).toHaveLength(2);
  expect(doc.querySelector("table")?.textContent).toContain("Conductivité");
  expect(doc.querySelector("section.print-word span")?.getAttribute("style")).toContain("rgb(20, 101, 89)");
  expect(doc.querySelector("a")?.hasAttribute("href")).toBe(false);
  expect(doc.getElementById("word-content")?.textContent).toContain("@page word-page-0");
});

it("refuse un fichier invalide et un fichier trop volumineux avant le rendu", async () => {
  const doc = frameDocument();
  const signal = new AbortController().signal;
  await expect(renderPrintableWord(new File(["illisible"], "erreur.docx"), doc, signal))
    .rejects.toThrow("DOCX valide");
  const oversized = Object.defineProperty(new File([], "grand.docx"), "size", { value: 25 * 1024 * 1024 + 1 });
  await expect(renderPrintableWord(oversized, doc, signal)).rejects.toThrow("dépasse 25 Mo");
  expect(doc.getElementById("word-content")?.textContent).toBe("");
});
