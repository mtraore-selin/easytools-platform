"use client";

import { useEffect, useId, useRef, useState } from "react";
import { imageFormats } from "../domain/image-formats";
import { drawBorderedImage } from "../infrastructure/image-border";
import { encodeCanvasImage, getMaxBorderThickness } from "../infrastructure/raster-image";
import { RasterImageWorkspace, type LoadedRasterImage } from "./RasterImageWorkspace";

function BorderEditor({ file, bitmap, format, signal }: LoadedRasterImage) {
  const limit = getMaxBorderThickness(bitmap.width, bitmap.height);
  const [thickness, setThickness] = useState(() => Math.min(limit, Math.max(1, Math.round(Math.min(bitmap.width, bitmap.height) * .04))));
  const [color, setColor] = useState("#ffffff");
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const colorId = useId();
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = bitmap.width + 2 * thickness;
  const height = bitmap.height + 2 * thickness;
  const scale = Math.min(1, 720 / width, 420 / height);
  const name = file.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const preview = context.canvas;
    context.clearRect(0, 0, preview.width, preview.height);
    context.save();
    context.imageSmoothingQuality = "high";
    context.scale(preview.width / width, preview.height / height);
    drawBorderedImage(context, bitmap, width, height, { thickness, color });
    context.restore();
  }, [bitmap, color, height, thickness, width]);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result);
  }, [result]);

  function invalidateExport() {
    setResult(null);
    setError("");
  }

  async function prepareDownload() {
    setBusy(true);
    setError("");
    try {
      const { blob } = await encodeCanvasImage(bitmap, width, height, "png", {
        alpha: true, border: { thickness, color },
      }, signal);
      setResult(URL.createObjectURL(blob));
    } catch (reason) {
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible d’exporter l’image.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <div className="enhancement-layout">
        <section className="image-conversion-result image-border-preview" aria-label="Aperçu en direct">
          <div className="orientation-preview">
            <canvas className="transparent-preview" role="img" aria-label="Image avec bordure" ref={canvas}
              width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} />
          </div>
          <p className="muted">{width} × {height} px</p>
        </section>
        <fieldset className="enhancement-settings image-border-settings" disabled={busy || !limit}>
          <legend>Bordure</legend>
          <div className="image-border-color">
            <label htmlFor={colorId}>Couleur</label>
            <input id={colorId} type="color" value={color} onChange={(event) => {
              setColor(event.currentTarget.value);
              invalidateExport();
            }} />
            <span className="muted" aria-hidden="true">{color.toUpperCase()}</span>
          </div>
          <label className="enhancement-setting">
            <span>Épaisseur</span><span aria-hidden="true">{thickness} px</span>
            <input type="range" min="0" max={limit} value={thickness} aria-valuetext={`${thickness} px`}
              onChange={(event) => {
                setThickness(event.currentTarget.valueAsNumber);
                invalidateExport();
              }} />
          </label>
        </fieldset>
      </div>
      {!limit && <p className="status" role="status">Cette image a déjà atteint la taille maximale. Réduisez-la pour ajouter une bordure.</p>}
      {error && <p className="error-panel" role="alert">{error}</p>}
      <div className="primary-actions merge-actions image-border-actions">
        {result ? (
          <a className="download-button" href={result} download={`${name}-bordure.png`}>Télécharger le PNG</a>
        ) : (
          <button type="button" className="merge-button" disabled={busy || !thickness}
            onClick={() => void prepareDownload()}>{busy ? "Export en cours…" : "Préparer le PNG"}</button>
        )}
      </div>
    </>
  );
}

export function BorderImageWorkspace() {
  return <RasterImageWorkspace title="Choisissez une image à encadrer" Editor={BorderEditor} />;
}
