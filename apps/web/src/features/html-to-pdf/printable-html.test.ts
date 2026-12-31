import { expect, it } from "vitest";
import { renderPrintableHtml } from "./printable-html";

it("préserve le contenu imprimable et les styles locaux", () => {
  const target = document.createElement("main");
  renderPrintableHtml(`
    <style>.titre { color: teal; }</style>
    <h1 class="titre" style="text-align: center">Document</h1>
    <img alt="Graphique" src="https://example.invalid/plot.png">
    <img alt="Pixel" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7">
    <a href="https://example.invalid/details">Détails</a>
    <iframe title="Contenu externe"></iframe>
    <script type="application/json">{}</script>
  `, target);
  expect(target.querySelector("h1")).toHaveClass("titre");
  expect(target.querySelector("h1")).toHaveAttribute("style", "text-align: center");
  expect(target.querySelector("style")).toHaveTextContent("color: teal");
  expect(target).toHaveTextContent("Graphique");
  expect(target.querySelectorAll("img")).toHaveLength(1);
  expect(target.querySelector("img")).toHaveAttribute("alt", "Pixel");
  expect(target.querySelector("a")).not.toHaveAttribute("href");
  expect(target.querySelector("iframe, script")).toBeNull();
  renderPrintableHtml("<p>Document suivant</p>", target);
  expect(target.textContent).toBe("Document suivant");
});
