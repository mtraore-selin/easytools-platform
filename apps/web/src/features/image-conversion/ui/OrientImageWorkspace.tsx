"use client";

import { useEffect, useRef, useState } from "react";
import { imageFormats } from "../domain/image-formats";
import { drawOrientedImage, initialOrientation, orientedSize, rotateImage, type ImageOrientation } from "../infrastructure/image-orientation";
import { encodeCanvasImage } from "../infrastructure/raster-image";

import { RasterImageWorkspace, type LoadedRasterImage } from "./RasterImageWorkspace";

function OrientationEditor({ file, bitmap, format, signal }: LoadedRasterImage) {
  const [orientation, setOrientation] = useState(initialOrientation);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width, height } = orientedSize(bitmap.width, bitmap.height, orientation);
  const scale = Math.min(1, 720 / width, 400 / height);
  const name = file.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";
  const unchanged = !orientation.turns && !orientation.flipHorizontal && !orientation.flipVertical;

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    drawOrientedImage(context, bitmap, orientation);
  }, [bitmap, orientation]);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result);
  }, [result]);

  function update(next: ImageOrientation) {
    setOrientation(next);
    setResult(null);
    setError("");
  }

  async function prepareDownload() {
    setBusy(true);
    setError("");
    try {
      const { blob } = await encodeCanvasImage(bitmap, width, height, format, { alpha: format !== "jpg", quality: .92, orientation }, signal);
      setResult(URL.createObjectURL(blob));
    } catch (reason) {
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible d’exporter l’image.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  const controls = [
    { label: "Pivoter à gauche", path: "M5 10a7 7 0 1 1 7 9M5 5v5h5", apply: () => rotateImage(orientation, -1) },
    { label: "Pivoter à droite", path: "M19 10a7 7 0 1 0-7 9m7-14v5h-5", apply: () => rotateImage(orientation, 1) },
    { label: "Retourner horizontalement", path: "M12 3v2m0 3v2m0 4v2m0 3v2M4 20h4V4L4 20Zm16 0h-4V4l4 16Z",
      pressed: orientation.flipHorizontal, apply: () => ({ ...orientation, flipHorizontal: !orientation.flipHorizontal }) },
    { label: "Retourner verticalement", path: "M3 12h2m3 0h2m4 0h2m3 0h2M4 4v4h16L4 4Zm0 16v-4h16L4 20Z",
      pressed: orientation.flipVertical, apply: () => ({ ...orientation, flipVertical: !orientation.flipVertical }) },
    { label: "Réinitialiser", path: "M4 8a9 9 0 1 1-1 7M4 3v5h5M12 8v4l3 2",
      disabled: unchanged, apply: () => initialOrientation },
  ];

  return (
    <>
      <section className="image-conversion-result orientation-editor" aria-label="Aperçu en direct">
        <fieldset className="orientation-controls" disabled={busy}>
          <legend className="sr-only">Orientation de l’image</legend>
          {controls.map(({ label, path, apply, pressed, disabled }) => (
            <button type="button" className="orientation-button" key={label} aria-label={label}
              aria-pressed={pressed} disabled={disabled} onClick={() => update(apply())}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={path} />
              </svg>
              <span aria-hidden="true">{label}</span>
            </button>
          ))}
        </fieldset>
        <div className="orientation-preview">
          <canvas className="transparent-preview" role="img" aria-label="Image orientée" ref={canvas}
            width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} />
        </div>
        <p className="muted" role="status">{width} × {height} px</p>
      </section>
      {error && <p className="error-panel" role="alert">{error}</p>}
      <div className="primary-actions merge-actions">
        {result ? (
          <a className="download-button" href={result} download={`${name}-orientee.${format}`}>Télécharger l’image</a>
        ) : (
          <button type="button" className="merge-button" disabled={busy || unchanged}
            onClick={() => void prepareDownload()}>{busy ? "Export en cours…" : "Préparer le téléchargement"}</button>
        )}
      </div>
    </>
  );
}

export function OrientImageWorkspace() {
  return <RasterImageWorkspace title="Choisissez une image à orienter" Editor={OrientationEditor} />;
}
