import type { PrintablePowerPoint } from "./read-printable-powerpoint";

export const powerpointFrameHtml = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'">
<title>Aperçu PowerPoint</title>
<style id="powerpoint-renderer"></style>
<style id="powerpoint-page"></style>
<style>
html, body { margin: 0; background: white; }
#powerpoint-content > .slide { margin: 0 auto; }
@media screen {
  #powerpoint-content { zoom: var(--preview-zoom, 1); }
  #powerpoint-content > .slide[data-active="false"] { display: none; }
}
@media print {
  html, body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  #powerpoint-content > .slide + .slide { break-before: page; }
}
</style></head>
<body><main id="powerpoint-content" class="pptxjs"></main></body></html>`;

export function mountPowerPoint(frame: Document, presentation: PrintablePowerPoint, filename: string) {
  const container = frame.getElementById("powerpoint-content");
  const renderStyles = frame.getElementById("powerpoint-renderer");
  const pageStyles = frame.getElementById("powerpoint-page");
  if (!container || !renderStyles || !pageStyles) return;
  const { width, height } = presentation;
  const template = frame.createElement("template");
  template.innerHTML = presentation.slides.map(({ html }) => html).join("");
  template.content.querySelectorAll("script, iframe, object, embed, link, meta, base, video, audio, form").forEach((node) => node.remove());
  for (const link of template.content.querySelectorAll("a")) {
    link.removeAttribute("href");
    link.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
  }
  const renderedSlides = Array.from(template.content.children).filter((node) => node.classList.contains("slide"));
  if (renderedSlides.length !== presentation.slides.length) throw new Error("Impossible d’afficher toutes les diapositives.");
  renderedSlides.forEach((slide, index) => {
    slide.setAttribute("data-active", index === 0 ? "true" : "false");
    slide.setAttribute("role", "region");
    slide.setAttribute("aria-label", `Diapositive ${presentation.slides[index]?.number ?? index + 1}`);
  });
  renderStyles.textContent = presentation.css;
  pageStyles.textContent = `@page { size: ${width}px ${height}px; margin: 0; }`;
  frame.title = filename.replace(/\.pptx$/i, "").slice(0, 130) || "Présentation";
  container.replaceChildren(...renderedSlides);
}

export function setPowerPointSlide(frame: Document, index: number) {
  const slides = frame.getElementById("powerpoint-content")?.children;
  if (!slides) return;
  for (const [position, slide] of Array.from(slides).entries()) {
    slide.setAttribute("data-active", position === index ? "true" : "false");
  }
}

export function fitPowerPointPreview(frame: HTMLIFrameElement, width: number, height: number) {
  const container = frame.contentDocument?.getElementById("powerpoint-content");
  if (!container || !frame.clientWidth || !frame.clientHeight) return;
  container.style.setProperty("--preview-zoom", String(Math.min(1, frame.clientWidth / width, frame.clientHeight / height)));
}
