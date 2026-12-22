"use client";

import { jpgToPngTool } from "@easytools/tool-manifest";
import { useEffect, useId, useRef, useState, type ComponentType } from "react";
import { identifyRasterFormat, rasterImageAccept, type RasterFormat } from "../domain/raster-format";
import { decodeRasterImage } from "../infrastructure/raster-image";

export interface LoadedRasterImage {
  readonly file: File;
  readonly bitmap: ImageBitmap;
  readonly format: RasterFormat;
  readonly signal: AbortSignal;
}

export function RasterImageWorkspace({ title, Editor }: {
  readonly title: string;
  readonly Editor: ComponentType<LoadedRasterImage>;
}) {
  const titleId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<LoadedRasterImage | null>(null);
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => { workspace.current?.setAttribute("data-ready", "true"); }, []);

  useEffect(() => {
    if (!file) return;
    const controller = new AbortController();
    const { signal } = controller;
    let bitmap: ImageBitmap | undefined;
    void (async () => {
      try {
        const format = await identifyRasterFormat(file);
        const decoded = await decodeRasterImage(file, format, signal);
        if (signal.aborted) {
          decoded.close();
          return;
        }
        bitmap = decoded;
        setImage({ file, format, bitmap, signal });
      } catch (reason) {
        if (!signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de lire l’image.");
      }
    })();

    return () => {
      controller.abort();
      bitmap?.close();
    };
  }, [file]);

  function choose(files: FileList | null) {
    if (!files?.length) return;
    if (files.length > 1 || files[0].size > jpgToPngTool.limits.maxFileBytes) {
      setError(files.length > 1 ? "Choisissez une seule image à la fois." : "L’image dépasse la limite de 25 Mo.");
      return;
    }
    setError("");
    if (files[0] !== file) {
      setImage(null);
      setFile(files[0]);
    }
  }

  return (
    <section className="workspace enhancement-workspace" aria-labelledby={titleId} data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id={titleId}>{title}</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum</p>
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
        {image && <Editor {...image} />}
      </div>
    </section>
  );
}
