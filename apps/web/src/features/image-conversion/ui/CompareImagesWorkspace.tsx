"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { prepareRasterPreview } from "../infrastructure/prepare-raster-preview";
import { ImagePicker, useImageSelection } from "./ImagePicker";

function ImageLayer({ pixels, label, hiddenWidth }: { pixels: ImageData; label: string; hiddenWidth?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    canvas.current?.getContext("2d")?.putImageData(pixels, 0, 0);
  }, [pixels]);

  return (
    <div className="image-comparison-layer transparent-preview"
      style={hiddenWidth === undefined ? undefined : { clipPath: `inset(0 ${hiddenWidth}% 0 0)` }}>
      <canvas ref={canvas} role="img" aria-label={label} width={pixels.width} height={pixels.height} />
    </div>
  );
}

export function CompareImagesWorkspace() {
  const original = useImageSelection(prepareRasterPreview);
  const modified = useImageSelection(prepareRasterPreview);
  const [split, setSplit] = useState(50);
  const ready = Boolean(original.image && modified.image);
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => { workspace.current?.setAttribute("data-ready", "true"); }, []);

  function moveDivider(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setSplit(Math.max(0, Math.min(100, Math.round((event.clientX - rect.left) / rect.width * 100))));
  }

  return (
    <section className="workspace enhancement-workspace" aria-labelledby="compare-images-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="compare-images-title">Choisissez deux images</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum par image.</p>
        <div className="image-comparison-columns">
          <ImagePicker label="Image originale" preview={original} />
          <ImagePicker label="Image retouchée" preview={modified} />
        </div>
        {(original.image || modified.image) && (
          <section className="image-conversion-result image-comparison" aria-label="Aperçu de la comparaison">
            <div className="image-comparison-stage" data-comparing={ready} onPointerDown={(event) => {
              if (!ready || !event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              moveDivider(event);
            }} onPointerMove={(event) => {
              if (ready && event.currentTarget.hasPointerCapture(event.pointerId)) moveDivider(event);
            }}>
              {modified.image && <ImageLayer pixels={modified.image} label="Aperçu de l’image retouchée" />}
              {original.image && <ImageLayer pixels={original.image} label="Aperçu de l’image originale"
                hiddenWidth={ready ? 100 - split : undefined} />}
              {ready && <span className="image-comparison-divider" aria-hidden="true" style={{ left: `${split}%` }}><span>↔</span></span>}
            </div>
            {ready ? (
              <div className="image-comparison-range">
                <span aria-hidden="true">Originale</span>
                <input type="range" min="0" max="100" value={split} aria-label="Séparateur de comparaison"
                  aria-valuetext={`${split} % originale, ${100 - split} % retouchée`}
                  onChange={(event) => setSplit(event.currentTarget.valueAsNumber)} />
                <span aria-hidden="true">Retouchée</span>
              </div>
            ) : <p className="muted">Ajoutez l’autre image pour les comparer.</p>}
          </section>
        )}
      </div>
    </section>
  );
}
