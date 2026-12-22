"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { rasterImageAccept } from "../domain/raster-format";
import { prepareRasterPreview } from "../infrastructure/prepare-raster-preview";

function useComparisonImage() {
  const [file, setFile] = useState<File | null>(null);
  const [pixels, setPixels] = useState<ImageData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);

  async function choose(files: FileList | null) {
    if (!files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule image pour cet emplacement.");
      return;
    }

    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setFile(files[0]);
    setPixels(null);
    setError("");
    setLoading(true);
    try {
      const image = await prepareRasterPreview(files[0], controller.signal);
      if (!controller.signal.aborted) setPixels(image);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible d’afficher cette image.");
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setLoading(false);
      }
    }
  }

  return { file, pixels, loading, error, choose };
}

function ImagePicker({ label, preview }: { label: string; preview: ReturnType<typeof useComparisonImage> }) {
  return (
    <div className="comparison-picker" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      void preview.choose(event.dataTransfer.files);
    }}>
      <label className="comparison-file-button">
        <span className="comparison-picker-name">{label}</span>
        <span className="comparison-picker-file">{preview.file?.name ?? "Choisir un fichier"}</span>
        <span className="comparison-picker-icon" aria-hidden="true">{preview.file ? "↺" : "+"}</span>
        <input className="sr-only" type="file" accept={rasterImageAccept}
          aria-label={preview.file ? `Changer l’${label.toLowerCase()}` : label} onChange={(event) => {
            void preview.choose(event.currentTarget.files);
            event.currentTarget.value = "";
          }} />
      </label>
      {preview.loading && <p className="muted" role="status">Chargement…</p>}
      {preview.error && <p className="error-panel" role="alert">{preview.error}</p>}
    </div>
  );
}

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
  const original = useComparisonImage();
  const modified = useComparisonImage();
  const [split, setSplit] = useState(50);
  const ready = Boolean(original.pixels && modified.pixels);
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
        {(original.pixels || modified.pixels) && (
          <section className="image-conversion-result image-comparison" aria-label="Aperçu de la comparaison">
            <div className="image-comparison-stage" data-comparing={ready} onPointerDown={(event) => {
              if (!ready || !event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              moveDivider(event);
            }} onPointerMove={(event) => {
              if (ready && event.currentTarget.hasPointerCapture(event.pointerId)) moveDivider(event);
            }}>
              {modified.pixels && <ImageLayer pixels={modified.pixels} label="Aperçu de l’image retouchée" />}
              {original.pixels && <ImageLayer pixels={original.pixels} label="Aperçu de l’image originale"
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
