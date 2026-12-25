"use client";

import { useEffect, useRef, useState } from "react";

import { imageFormats, imageTargets, type ImageFormat } from "../domain/image-formats";
import { identifyRasterFormat, rasterImageAccept } from "../domain/raster-format";
import { convertImage } from "../infrastructure/convert-image";

interface Conversion {
  readonly url: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export function ImageConversionWorkspace({ sourceFormat }: { readonly sourceFormat: ImageFormat | "jpg-or-png" | "raster" }) {
  const removesMetadata = sourceFormat === "raster";
  const targetFormat = removesMetadata ? "png" : sourceFormat === "jpg-or-png" ? "webp" : imageTargets[sourceFormat];
  const sourceType = sourceFormat === "jpg-or-png"
    ? { label: "JPG ou PNG", accept: `${imageFormats.jpg.accept},${imageFormats.png.accept}` }
    : removesMetadata ? { label: "JPG, PNG ou WebP", accept: rasterImageAccept } : imageFormats[sourceFormat];
  const targetLabel = imageFormats[targetFormat].label;
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Conversion | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);

  async function convert(files: FileList | null): Promise<void> {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule image à la fois.");
      return;
    }
    const source = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFile(source);
    setBusy(true);
    setError("");
    setResult(null);
    setStatus(removesMetadata ? "Nettoyage de l’image…" : `Conversion du ${sourceType.label}…`);
    try {
      const format = removesMetadata || sourceFormat === "jpg-or-png" ? await identifyRasterFormat(source) : sourceFormat;
      if (sourceFormat === "jpg-or-png" && format !== "jpg" && format !== "png") {
        throw new Error("Choisissez une image JPG ou PNG.");
      }
      const rasterTarget = removesMetadata ? "png" : targetFormat === "webp" ? "webp" : undefined;
      const { blob, width, height } = rasterTarget
        ? await convertImage(source, format, controller.signal, rasterTarget)
        : await convertImage(source, format, controller.signal);
      controller.signal.throwIfAborted();
      const basename = source.name.replace(imageFormats[format].extension, "").slice(0, 130) || "image";
      const suffix = removesMetadata ? "-sans-metadonnees" : "";
      setResult({ url: URL.createObjectURL(blob), name: `${basename}${suffix}.${targetFormat}`, width, height });
      setStatus(`Votre ${targetLabel} est prêt.`);
    } catch (reason) {
      if (!controller.signal.aborted) {
        setStatus("");
        setError(reason instanceof Error ? reason.message : "Impossible de convertir ce fichier.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="image-conversion-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="image-conversion-title">{removesMetadata ? "Choisissez une image à nettoyer" : `Choisissez une image ${sourceType.label}`}</h2>
        <p className="workspace-intro">{sourceFormat === "svg" ? 2 : 25} Mo, 16 millions de pixels et 8 192 pixels par côté maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            void convert(event.dataTransfer.files);
          }}>
          {file ? <p className="loaded-document">{file.name}</p> : (
            <p>{removesMetadata ? "Déposez une image ici" : `Déposez un ${sourceType.label} ici`}</p>
          )}
          <label className="file-button">
            {file ? "Changer d’image" : removesMetadata ? "Choisir une image" : `Choisir un fichier ${sourceType.label}`}
            <input className="sr-only" type="file" accept={sourceType.accept} disabled={busy}
              onChange={(event) => {
                void convert(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {result && (
          <section aria-labelledby="image-conversion-result-title" className="image-conversion-result">
            <h3 id="image-conversion-result-title">Aperçu du {targetLabel}</h3>
            <p className="muted">{result.width} × {result.height} px</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- The image is a local object URL. */}
            <img className={removesMetadata || targetFormat === "webp" ? "transparent-preview" : undefined}
              src={result.url} alt={removesMetadata ? "Image nettoyée" : "Image convertie"} width={result.width} height={result.height} />
            <a className="download-button" href={result.url} download={result.name}>
              {removesMetadata ? "Télécharger le PNG nettoyé" : `Télécharger le ${targetLabel}`}
            </a>
          </section>
        )}
      </div>
    </section>
  );
}
