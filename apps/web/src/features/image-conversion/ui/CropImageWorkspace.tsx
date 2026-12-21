"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cropImageTool } from "@easytools/tool-manifest";
import { identifyRasterFormat, rasterImageAccept } from "../domain/raster-format";
import { decodeRasterImage, encodeCanvasImage } from "../infrastructure/raster-image";

const fields = [
  { key: "x", label: "Depuis la gauche" },
  { key: "y", label: "Depuis le haut" },
  { key: "width", label: "Largeur" },
  { key: "height", label: "Hauteur" },
] as const;

interface Point { x: number; y: number }
interface Crop extends Point { width: number; height: number }

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function pointOnImage(event: PointerEvent, width: number, height: number): Point {
  const bounds = event.currentTarget.getBoundingClientRect();
  return {
    x: clamp((event.clientX - bounds.left) / bounds.width * width, 0, width),
    y: clamp((event.clientY - bounds.top) / bounds.height * height, 0, height),
  };
}

function selectionFromPoints(start: Point, end: Point): Crop {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x),
    height: Math.abs(start.y - end.y),
  };
}

function CropEditor({ file, bitmap, signal }: { file: File; bitmap: ImageBitmap; signal: AbortSignal }) {
  const { width, height } = bitmap;
  const fullImage = { x: 0, y: 0, width, height };
  const [crop, setCrop] = useState<Crop>(fullImage);
  const [draft, setDraft] = useState<Crop | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; start: Point } | null>(null);
  const scale = Math.min(1, 720 / width, 400 / height);
  const selection = draft ?? crop;
  const hasCrop = crop.width < width || crop.height < height;

  useEffect(() => {
    const preview = canvas.current;
    if (preview) preview.getContext("2d")?.drawImage(bitmap, 0, 0, preview.width, preview.height);
  }, [bitmap]);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result);
  }, [result]);

  function changeCrop(next: Crop) {
    setCrop(next);
    setResult(null);
    setError("");
  }

  function updateField(key: keyof Crop, value: number) {
    if (!Number.isFinite(value)) return crop;
    const next = { ...crop, [key]: value };
    next.x = clamp(next.x, 0, width - 1);
    next.y = clamp(next.y, 0, height - 1);
    next.width = clamp(next.width, 1, width - next.x);
    next.height = clamp(next.height, 1, height - next.y);
    if (next[key] !== crop[key]) changeCrop(next);
    return next;
  }

  async function exportCrop() {
    if (!hasCrop || busy || drag.current) return;
    setBusy(true);
    setError("");
    try {
      const cropped = await createImageBitmap(bitmap, crop.x, crop.y, crop.width, crop.height);
      try {
        const { blob } = await encodeCanvasImage(cropped, crop.width, crop.height, "png", { alpha: true }, signal);
        setResult(URL.createObjectURL(blob));
      } finally {
        cropped.close();
      }
    } catch (reason) {
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de recadrer l’image.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <div className="enhancement-layout crop-layout">
        <div>
          <p id="crop-instructions" className="muted">Glissez sur l’image pour encadrer la partie à garder.</p>
          <div className="crop-preview" aria-describedby="crop-instructions"
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0 || busy) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { id: event.pointerId, start: pointOnImage(event, width, height) };
            }}
            onPointerMove={(event) => {
              if (drag.current?.id !== event.pointerId) return;
              setDraft(selectionFromPoints(drag.current.start, pointOnImage(event, width, height)));
            }}
            onPointerUp={(event) => {
              if (drag.current?.id !== event.pointerId) return;
              const next = selectionFromPoints(drag.current.start, pointOnImage(event, width, height));
              drag.current = null;
              setDraft(null);
              if (next.width > 0 && next.height > 0) changeCrop(next);
            }}
            onLostPointerCapture={(event) => {
              if (drag.current?.id !== event.pointerId) return;
              drag.current = null;
              setDraft(null);
            }}>
            <canvas ref={canvas} role="img" aria-label="Image à recadrer"
              width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))} />
            <div className="crop-outline" aria-hidden="true" style={{
              left: `${selection.x / width * 100}%`,
              top: `${selection.y / height * 100}%`,
              width: `${selection.width / width * 100}%`,
              height: `${selection.height / height * 100}%`,
            }} />
          </div>
        </div>
        <fieldset className="enhancement-settings" disabled={busy}>
          <legend>Zone à garder (px)</legend>
          <div className="resize-fields">
            {fields.map(({ key, label }) => (
              <label className="sign-name" key={`${key}-${crop[key]}`}>
                {label}
                <input type="number" step="1" defaultValue={crop[key]}
                  min={key === "x" || key === "y" ? 0 : 1}
                  onBlur={(event) => {
                    event.currentTarget.value = String(updateField(key, event.currentTarget.valueAsNumber)[key]);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }} />
              </label>
            ))}
          </div>
          <button type="button" className="cancel-button crop-reset" disabled={!hasCrop}
            onClick={() => changeCrop(fullImage)}>Réinitialiser la zone</button>
        </fieldset>
      </div>
      {error && <p className="error-panel" role="alert">{error}</p>}
      <div className="primary-actions merge-actions">
        {result ? (
          <a className="download-button" href={result} download={`${file.name.replace(/\.[^.]+$/, "")}-recadree.png`}>
            Télécharger le PNG recadré
          </a>
        ) : (
          <button type="button" className="merge-button" disabled={!hasCrop || busy}
            onClick={() => void exportCrop()}>{busy ? "Recadrage en cours…" : "Recadrer l’image"}</button>
        )}
      </div>
    </>
  );
}

export function CropImageWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<{ file: File; bitmap: ImageBitmap; signal: AbortSignal } | null>(null);
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => { workspace.current?.setAttribute("data-ready", "true"); }, []);

  useEffect(() => {
    if (!file) return;
    const controller = new AbortController();
    const { signal } = controller;
    let bitmap: ImageBitmap | undefined;
    void identifyRasterFormat(file).then((format) => decodeRasterImage(file, format, signal)).then((image) => {
      if (signal.aborted) {
        image.close();
        return;
      }
      bitmap = image;
      setLoaded({ file, bitmap, signal });
    }).catch((reason) => {
      if (!signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de lire l’image.");
    });
    return () => {
      controller.abort();
      bitmap?.close();
    };
  }, [file]);

  function choose(files: FileList | null) {
    if (!files?.length) return;
    if (files.length > 1 || files[0].size > cropImageTool.limits.maxFileBytes) {
      setError(files.length > 1 ? "Choisissez une seule image à la fois." : "L’image dépasse la limite de 25 Mo.");
      return;
    }
    setError("");
    if (file !== files[0]) {
      setLoaded(null);
      setFile(files[0]);
    }
  }

  const image = loaded?.file === file ? loaded : null;
  return (
    <section className="workspace enhancement-workspace" aria-labelledby="crop-image-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="crop-image-title">Choisissez une image à recadrer</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum · Export en PNG</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          choose(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez une image ici</p>}
          <label className="file-button">
            {file ? "Changer d’image" : "Choisir une image"}
            <input className="sr-only" type="file" accept={rasterImageAccept} onChange={(event) => {
              choose(event.currentTarget.files);
              event.currentTarget.value = "";
            }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        {file && !image && !error && <p className="status" role="status">Chargement de l’image…</p>}
        {image && <CropEditor {...image} />}
      </div>
    </section>
  );
}
