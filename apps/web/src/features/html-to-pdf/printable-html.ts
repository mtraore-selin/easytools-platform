const htmlNamespace = "http://www.w3.org/1999/xhtml";
const tags = new Set([
  "a", "abbr", "address", "article", "aside", "b", "bdi", "bdo", "blockquote", "br", "caption", "cite", "code", "col", "colgroup",
  "dd", "del", "div", "dl", "dt", "em", "figcaption", "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr",
  "i", "img", "ins", "kbd", "li", "main", "mark", "nav", "ol", "p", "pre", "q", "ruby", "rp", "rt", "s", "samp", "section",
  "small", "span", "strong", "style", "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "time", "tr", "u", "ul", "var", "wbr",
]);
const attributes = new Set([
  "alt", "class", "colspan", "datetime", "dir", "height", "id", "lang", "media", "reversed", "rowspan", "scope",
  "span", "start", "style", "title", "type", "value", "width",
]);
const embeddedImage = /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i;

export const htmlFrameHtml = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Document HTML</title>
<style>
  body { margin: 0; overflow-wrap: anywhere; }
  img { max-width: 100%; }
  @media screen { body { padding: clamp(1rem, 5vw, 2rem); } }
  @page { size: A4; margin: 17mm; }
  @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
</style></head>
<body id="html-document"></body></html>`;

export function renderPrintableHtml(source: string, target: HTMLElement) {
  const document = target.ownerDocument;
  // Parse in a template so resources cannot load before the allowlists are applied.
  const template = document.createElement("template");
  template.innerHTML = source;
  for (const element of template.content.querySelectorAll("*")) {
    const tag = element.localName;
    if (element.namespaceURI !== htmlNamespace || !tags.has(tag)) {
      element.remove();
      continue;
    }
    const keepImage = tag === "img" && embeddedImage.test(element.getAttribute("src") ?? "");
    if (tag === "img" && !keepImage) {
      element.replaceWith(document.createTextNode(element.getAttribute("alt") ?? ""));
      continue;
    }
    for (const attribute of Array.from(element.attributes)) {
      if (attribute.namespaceURI || (!attributes.has(attribute.name) && !(keepImage && attribute.name === "src"))) {
        element.removeAttributeNode(attribute);
      }
    }
  }
  target.replaceChildren(template.content);
}
