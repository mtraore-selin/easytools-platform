import { readJpegDimensions } from "../image-conversion/domain/jpeg-dimensions";
import { readPngDimensions } from "../image-conversion/domain/png-dimensions";
import { readWebpDimensions } from "../image-conversion/domain/webp-dimensions";
import { assertSize } from "../image-conversion/infrastructure/raster-image";
import { readEpub, resolveBookPath } from "./read-epub";

const xhtml = "http://www.w3.org/1999/xhtml";
const tags = new Set([
  "article", "aside", "b", "blockquote", "br", "caption", "code", "dd", "div", "dl", "dt", "em",
  "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "li", "ol", "p",
  "pre", "section", "small", "span", "strong", "sub", "sup", "table", "tbody", "td", "th", "thead", "tr", "ul",
]);
const ignored = new Set(["audio", "embed", "form", "iframe", "noscript", "object", "script", "style", "template", "video"]);

function rasterBlob(path: string, bytes: Uint8Array): Blob | null {
  try {
    const format = path.match(/\.(jpe?g|png|webp)$/i)?.[1].toLowerCase();
    const dimensions = format === "png" ? readPngDimensions(bytes)
      : format === "webp" ? readWebpDimensions(bytes, bytes.length)
        : format ? readJpegDimensions(bytes) : null;
    if (!dimensions) return null;
    assertSize(dimensions.width, dimensions.height);
    return new Blob([new Uint8Array(bytes)], { type: `image/${format === "jpg" ? "jpeg" : format}` });
  } catch {
    return null;
  }
}

export async function preparePrintableEpub(file: File, signal: AbortSignal) {
  const book = await readEpub(file, signal);
  const content = document.createElement("div");
  const images: HTMLImageElement[] = [];
  const urls = new Map<string, string>();
  const imageAssets = new Map<string, Blob>();
  const release = () => {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    urls.clear();
    imageAssets.clear();
  };
  let omittedImages = 0;

  function image(node: Element, parent: Node, chapterPath: string) {
    const path = resolveBookPath(chapterPath, node.getAttribute("src") ?? "");
    const alt = node.getAttribute("alt") ?? "";
    let url = path ? urls.get(path) : undefined;
    if (!url && path && book.entries[path]) {
      const blob = rasterBlob(path, book.entries[path]);
      if (blob) {
        url = URL.createObjectURL(blob);
        urls.set(path, url);
        imageAssets.set(url, blob);
      }
    }
    if (!url) {
      omittedImages++;
      if (alt) parent.appendChild(document.createTextNode(alt));
      return;
    }
    const element = document.createElement("img");
    element.alt = alt;
    element.src = url;
    parent.appendChild(element);
    images.push(element);
  }

  function append(node: Node, parent: Node, chapterPath: string, depth: number) {
    if (depth > 100) throw new Error("La structure de cet EPUB est trop complexe.");
    if (node.nodeType === Node.TEXT_NODE) {
      parent.appendChild(document.createTextNode(node.textContent ?? ""));
      return;
    }
    if (!(node instanceof Element)) return;
    const tag = node.localName.toLowerCase();
    if (tag === "svg") omittedImages++;
    if ((node.namespaceURI && node.namespaceURI !== xhtml) || ignored.has(tag)) return;
    if (tag === "img") {
      image(node, parent, chapterPath);
      return;
    }
    const destination = tags.has(tag) ? document.createElement(tag) : parent;
    if (destination instanceof HTMLElement) {
      const direction = node.getAttribute("dir");
      if (destination !== parent && (direction === "ltr" || direction === "rtl" || direction === "auto")) destination.dir = direction;
      if (destination !== parent) parent.appendChild(destination);
    }
    for (const child of node.childNodes) append(child, destination, chapterPath, depth + 1);
  }

  try {
    for (const { body, path } of book.chapters) {
      signal.throwIfAborted();
      const chapter = document.createElement("section");
      chapter.className = "epub-chapter";
      for (const node of body.childNodes) append(node, chapter, path, 0);
      content.appendChild(chapter);
    }
    await Promise.all(images.map((element) => element.decode().catch(() => {
      omittedImages++;
      element.replaceWith(document.createTextNode(element.alt));
    })));
    signal.throwIfAborted();
    if (!content.textContent?.trim() && !content.querySelector("img")) {
      throw new Error("Cet EPUB ne contient aucun contenu imprimable.");
    }
    return { title: book.title, author: book.author, language: book.language, content, omittedImages, imageAssets, release };
  } catch (reason) {
    release();
    throw reason;
  }
}
