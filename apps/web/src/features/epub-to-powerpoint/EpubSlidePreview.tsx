"use client";

import { useState } from "react";
import type { EpubSlide } from "./epub-presentation";

export function EpubSlidePreview({ slides, language }: { readonly slides: EpubSlide[]; readonly language?: string }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index];
  return (
    <section className="workspace" aria-labelledby="slide-preview-title">
      <div className="workspace-card">
        <h2 id="slide-preview-title">Aperçu de la présentation</h2>
        <div className="epub-slide-navigation">
          <button type="button" aria-label="Diapositive précédente" disabled={index === 0}
            onClick={() => setIndex(index - 1)}>‹</button>
          <select aria-label="Diapositive affichée" value={index} onChange={(event) => setIndex(Number(event.currentTarget.value))}>
            {slides.map((_, position) => <option key={position} value={position}>Diapositive {position + 1} sur {slides.length}</option>)}
          </select>
          <button type="button" aria-label="Diapositive suivante" disabled={index === slides.length - 1}
            onClick={() => setIndex(index + 1)}>›</button>
        </div>
        <div className="epub-slide-frame">
          <article className={`epub-slide epub-slide--${slide.kind}`} aria-live="polite" lang={language} dir="auto">
            <h3>{slide.title}</h3>
            {slide.kind === "cover" && <p>{slide.author}</p>}
            {slide.kind === "text" && <p>{slide.text}</p>}
            {slide.kind === "image" && (
              // The source is an object URL for an illustration validated by the EPUB reader.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.image.src} alt={slide.image.alt || "Illustration"} />
            )}
            {slide.kind !== "cover" && <span aria-hidden="true">{index + 1}</span>}
          </article>
        </div>
      </div>
    </section>
  );
}
