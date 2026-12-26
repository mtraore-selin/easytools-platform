import { epubToPdfTool } from "@easytools/tool-manifest";
import { unzip, type Unzipped } from "fflate";

const maxExpandedBytes = 50 * 1024 * 1024;
const invalidEpub = "Impossible de lire cet EPUB. Vérifiez que le fichier est valide.";

function expand(bytes: Uint8Array, signal: AbortSignal): Promise<Unzipped> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    let total = 0;
    let count = 0;
    const stop = unzip(bytes, {
      filter: ({ originalSize, size, compression }) => {
        total += compression === 0 ? size : originalSize;
        if (++count > 5_000 || total > maxExpandedBytes) throw new Error("Cet EPUB est trop volumineux une fois décompressé.");
        return true;
      },
    }, (error, entries) => {
      signal.removeEventListener("abort", cancel);
      if (error) reject(error.message.includes("décompressé") ? error : new Error(invalidEpub));
      else resolve(entries);
    });

    function cancel() {
      stop();
      reject(signal.reason);
    }

    signal.addEventListener("abort", cancel, { once: true });
  });
}

export function resolveBookPath(from: string, href: string): string | null {
  const [reference] = href.trim().split(/[?#]/, 1);
  if (!reference || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(reference)) return null;
  const parts = from.split("/").slice(0, -1);
  for (const component of reference.split("/")) {
    let part: string;
    try {
      part = decodeURIComponent(component);
    } catch {
      return null;
    }
    if (/[\/\\:\p{Cc}]/u.test(part)) return null;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else if (part && part !== ".") {
      parts.push(part);
    }
  }
  return parts.join("/");
}

function readXml(entries: Unzipped, path: string): Document {
  const bytes = entries[path];
  if (!bytes) throw new Error(invalidEpub);
  const encoding = bytes[0] === 255 && bytes[1] === 254 ? "utf-16le"
    : bytes[0] === 254 && bytes[1] === 255 ? "utf-16be" : "utf-8";
  const text = new TextDecoder(encoding).decode(bytes);
  if (/<!ENTITY/i.test(text)) throw new Error(invalidEpub);
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.getElementsByTagNameNS("*", "parsererror").length) throw new Error(invalidEpub);
  return document;
}

function elements(parent: Document | Element, name: string) {
  return Array.from(parent.getElementsByTagNameNS("*", name));
}

export async function readEpub(file: File, signal: AbortSignal) {
  if (file.size > epubToPdfTool.limits.maxFileBytes) throw new Error("L’EPUB dépasse 25 Mo.");
  const entries = await expand(new Uint8Array(await file.arrayBuffer()), signal);
  signal.throwIfAborted();
  if (new TextDecoder().decode(entries.mimetype).trim() !== "application/epub+zip") throw new Error(invalidEpub);

  const container = readXml(entries, "META-INF/container.xml");
  const rootfile = elements(container, "rootfile")[0]?.getAttribute("full-path");
  const packagePath = rootfile && resolveBookPath("", rootfile);
  if (!packagePath) throw new Error(invalidEpub);
  const book = readXml(entries, packagePath);
  if (elements(book, "meta").some((node) =>
    node.getAttribute("property") === "rendition:layout" && node.textContent?.trim() === "pre-paginated")) {
    throw new Error("Les EPUB à mise en page fixe ne sont pas pris en charge.");
  }
  const encrypted = new Set(entries["META-INF/encryption.xml"]
    ? elements(readXml(entries, "META-INF/encryption.xml"), "CipherReference")
      .map((node) => resolveBookPath("", node.getAttribute("URI") ?? ""))
    : []);
  const manifest = new Map(elements(book, "item").map((item) => [item.getAttribute("id"), item]));
  const chapterPaths = elements(book, "itemref").map((ref) => {
    const item = manifest.get(ref.getAttribute("idref"));
    const path = resolveBookPath(packagePath, item?.getAttribute("href") ?? "");
    if (item?.getAttribute("media-type") !== "application/xhtml+xml" || !path) throw new Error(invalidEpub);
    if (encrypted.has(path)) throw new Error("Cet EPUB contient des chapitres protégés.");
    return path;
  });
  if (!chapterPaths.length) throw new Error("Cet EPUB ne contient aucun chapitre lisible.");
  const title = elements(book, "title")[0]?.textContent?.trim() || file.name.replace(/\.epub$/i, "") || "Livre numérique";
  const author = elements(book, "creator")[0]?.textContent?.trim();
  const language = elements(book, "language")[0]?.textContent?.trim();
  return {
    title, author, language, entries,
    chapters: chapterPaths.map((path) => {
      const body = elements(readXml(entries, path), "body")[0];
      if (!body) throw new Error(invalidEpub);
      return { path, body };
    }),
  };
}
