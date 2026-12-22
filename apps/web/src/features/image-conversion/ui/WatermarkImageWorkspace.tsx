"use client";

import { useEffect, useRef, useState } from "react";
import { imageFormats } from "../domain/image-formats";
import { drawImageWatermark, watermarkPositions, type ImageWatermark } from "../infrastructure/image-watermark";
import { encodeCanvasImage } from "../infrastructure/raster-image";
import { RasterImageWorkspace, type LoadedRasterImage } from "./RasterImageWorkspace";

function WatermarkEditor({ bitmap, file, format, signal }: LoadedRasterImage) {
  const [settings, setSettings] = useState<ImageWatermark>({ text: "", opacity: 70, position: "bottom-right" });
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = bitmap;
  const scale = Math.min(1, 720 / width, 420 / height);
  const text = settings.text.trim();
  const name = file.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const preview = context.canvas;
    context.clearRect(0, 0, preview.width, preview.height);
    context.drawImage(bitmap, 0, 0, preview.width, preview.height);
    if (text) {
      context.save();
      context.scale(preview.width / width, preview.height / height);
      drawImageWatermark(context, width, height, { ...settings, text });
      context.restore();
    }
  }, [bitmap, height, settings, text, width]);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result);
  }, [result]);

  function update(patch: Partial<ImageWatermark>) {
    setSettings((current) => ({ ...current, ...patch }));
    setResult(null);
    setError("");
  }

  async function prepareDownload() {
    setBusy(true);
    setError("");
    try {
      const { blob } = await encodeCanvasImage(bitmap, width, height, "png", {
        alpha: true, watermark: { ...settings, text },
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
        <section className="image-conversion-result image-watermark-preview" aria-label="Aperçu en direct">
          <div className="orientation-preview">
            <canvas className="transparent-preview" role="img" aria-label="Aperçu du filigrane" ref={canvas}
              width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} />
          </div>
          <p className="muted">{width} × {height} px</p>
        </section>
        <fieldset className="enhancement-settings image-watermark-settings" disabled={busy}>
          <legend>Filigrane</legend>
          <label className="sign-name">
            Texte du filigrane
            <input maxLength={80} placeholder="Ex. © Votre nom" value={settings.text}
              onChange={(event) => update({ text: event.currentTarget.value })} />
          </label>
          <label className="sign-page">
            Position
            <select value={settings.position} onChange={(event) => {
              const position = watermarkPositions[event.currentTarget.selectedIndex];
              if (position) update({ position: position.value });
            }}>
              {watermarkPositions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="enhancement-setting">
            <span>Opacité</span><span aria-hidden="true">{settings.opacity} %</span>
            <input type="range" min="10" max="100" value={settings.opacity} aria-valuetext={`${settings.opacity} %`}
              onChange={(event) => update({ opacity: event.currentTarget.valueAsNumber })} />
          </label>
        </fieldset>
      </div>
      {error && <p className="error-panel" role="alert">{error}</p>}
      <div className="primary-actions merge-actions image-watermark-actions">
        {result ? (
          <a className="download-button" href={result} download={`${name}-filigrane.png`}>Télécharger le PNG</a>
        ) : (
          <button type="button" className="merge-button" disabled={busy || !text}
            onClick={() => void prepareDownload()}>{busy ? "Export en cours…" : "Préparer le PNG"}</button>
        )}
      </div>
    </>
  );
}

export function WatermarkImageWorkspace() {
  return <RasterImageWorkspace title="Choisissez une image" Editor={WatermarkEditor} />;
}
