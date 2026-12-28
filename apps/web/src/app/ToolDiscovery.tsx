"use client";

import Link from "next/link";
import { useId, useRef, useState, type ReactNode } from "react";
import { ToolIcon } from "./ToolIcon";
import { toolModules } from "./tool-directory";

const aliases: Record<string, string> = {
  "crop-image": "couper rognage rogner",
  "orient-image": "rotation miroir gauche droite",
  "remove-image-background": "détourer photo fond transparent",
  "grayscale-image": "gris niveaux de gris",
  "enhance-image": "netteté contraste",
  "adjust-image-colors": "luminosité saturation éclaircir assombrir",
  "watermark-image": "copyright texte mention",
  "compare-images": "avant après différence retouche",
  "assemble-images": "collage montage joindre photo",
  "border-image": "cadre contour encadrer",
  "compress-image-batch": "plusieurs zip poids",
  "resize-image-batch": "plusieurs zip taille dimensions pixels",
  "remove-image-metadata": "exif gps xmp localisation nettoyer confidentialité",
  "merge-pdf": "assembler joindre combiner",
  "split-pdf": "séparer scinder",
  "redact-pdf": "masquer anonymiser",
  "ocr-pdf": "ocr numérisé rechercher",
  "ocr-image": "ocr extraire texte photo capture transcription",
  "protect-pdf": "verrouiller chiffrer",
  "epub-to-pdf": "livre ebook imprimer",
  "epub-to-word": "livre ebook docx modifiable",
  "epub-to-powerpoint": "livre ebook pptx présentation diapositives modifiables",
  "pdf-to-epub": "livre ebook liseuse lecture adaptable",
  "pdf-to-word": "docx bureautique modifiable éditable",
  "pdf-to-excel": "xlsx tableaux tableur feuilles cellules",
  "pdf-to-powerpoint": "pptx présentation diapositives modifiables",
  "word-to-pdf": "docx bureautique imprimer",
  "excel-to-pdf": "xlsx tableur feuilles tableaux imprimer",
  "powerpoint-to-pdf": "pptx présentation diapositives imprimer",
};

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
}

export function ToolDiscovery({ category, children }: { category?: keyof typeof toolModules; children: ReactNode }) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  const terms = normalize(query).split(" ").filter(Boolean);
  const searching = terms.length > 0;
  const modules = category ? [toolModules[category]] : Object.values(toolModules);
  const placeholder = category === "pdf" ? "Rechercher un outil PDF…"
    : category === "image" ? "Rechercher un outil image…"
      : category === "convert" ? "Rechercher un format…" : "Rechercher un outil…";
  const results = modules.flatMap((module) => module.groups.flatMap(({ items }) =>
    items.filter(({ tool, label }) => {
      const haystack = normalize(`${label} ${module.title} ${aliases[tool.id] ?? ""}`);
      return searching && terms.every((term) => haystack.includes(term));
    }).map((item) => ({ ...item, module }))));

  function clearSearch() {
    setQuery("");
    input.current?.focus();
  }

  return (
    <>
      <search className="tool-search" aria-label="Recherche d’outils">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />
        </svg>
        <input ref={input} type="search" aria-label="Rechercher un outil" aria-controls={resultsId}
          placeholder={placeholder} value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          onKeyDown={(event) => { if (event.key === "Escape" && query) clearSearch(); }} />
        {query && (
          <button type="button" onClick={clearSearch} aria-label="Effacer la recherche">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="m7 7 10 10M17 7 7 17" />
            </svg>
          </button>
        )}
      </search>
      <div id={resultsId} className="tool-search-results" hidden={!searching}>
        <p role="status">{results.length ? `${results.length} ${results.length === 1 ? "outil trouvé" : "outils trouvés"}`
          : "Aucun outil trouvé. Essayez un autre mot ou format."}</p>
        <ul className="directory-links">
          {results.map(({ tool, label, module }) => (
            <li className={`module-tint--${tool.category}`} key={tool.id}>
              <Link href={tool.path} prefetch={false}>
                <ToolIcon toolId={tool.id} category={tool.category} />
                <span className="catalog-tool-name">{label}<small>{module.name}</small></span>
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div hidden={searching}>{children}</div>
    </>
  );
}
