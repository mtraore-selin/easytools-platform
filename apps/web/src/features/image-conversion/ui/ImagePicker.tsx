"use client";

import { useEffect, useRef, useState } from "react";
import { rasterImageAccept } from "../domain/raster-format";

export function useImageSelection<T>(load: (file: File, signal: AbortSignal) => Promise<T>, release?: (image: T) => void) {
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<T | null>(null);
  const resource = useRef<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => {
    active.current?.abort();
    if (resource.current !== null) release?.(resource.current);
    resource.current = null;
  }, [release]);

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
    if (resource.current !== null) release?.(resource.current);
    resource.current = null;
    setImage(null);
    setError("");
    setLoading(true);
    try {
      const loaded = await load(files[0], controller.signal);
      if (controller.signal.aborted) release?.(loaded);
      else {
        resource.current = loaded;
        setImage(loaded);
      }
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible d’afficher cette image.");
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setLoading(false);
      }
    }
  }

  return { file, image, loading, error, choose };
}

export function ImagePicker<T>({ label, preview, disabled = false }: {
  readonly label: string;
  readonly preview: ReturnType<typeof useImageSelection<T>>;
  readonly disabled?: boolean;
}) {
  return (
    <div className="comparison-picker" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault();
      if (!disabled) void preview.choose(event.dataTransfer.files);
    }}>
      <label className="comparison-file-button">
        <span className="comparison-picker-name">{label}</span>
        <span className="comparison-picker-file">{preview.file?.name ?? "Choisir un fichier"}</span>
        <span className="comparison-picker-icon" aria-hidden="true">{preview.file ? "↺" : "+"}</span>
        <input className="sr-only" type="file" accept={rasterImageAccept} disabled={disabled}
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
