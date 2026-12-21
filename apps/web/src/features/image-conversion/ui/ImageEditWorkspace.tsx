"use client";

import { useEffect, useRef, useState } from "react";
import { rasterImageAccept } from "../domain/raster-format";
import { defaultEnhancement, type EnhancementSettings } from "../domain/enhance-pixels";
import { editRasterImage, type RasterEdit } from "../infrastructure/edit-raster-image";
import { EnhancementPreview } from "./EnhancementPreview";

const controls = [
  { key: "sharpness", label: "Netteté" },
  { key: "contrast", label: "Contraste" },
] as const;

interface Preview {
  readonly url: string;
  readonly originalUrl?: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
}

export function ImageEditWorkspace({ kind }: { readonly kind: RasterEdit["kind"] }) {
  const [file, setFile] = useState<File | null>(null);
  const [settings, setSettings] = useState(defaultEnhancement);
  const [result, setResult] = useState<Preview | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);
  const isGrayscale = kind === "grayscale";

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (!result) return;
    return () => {
      URL.revokeObjectURL(result.url);
      if (result.originalUrl) URL.revokeObjectURL(result.originalUrl);
    };
  }, [result]);

  function chooseFile(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule image à la fois.");
      return;
    }
    setFile(files[0]);
    setResult(null);
    setSettings(defaultEnhancement);
    setError("");
    setStatus("");
  }

  function updateSetting(key: keyof EnhancementSettings, value: number) {
    setSettings((current) => ({ ...current, [key]: value }));
    setResult(null);
    setError("");
    setStatus("");
  }

  async function apply() {
    if (!file || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setResult(null);
    setBusy(true);
    setStatus("Retouche en cours…");
    setError("");
    try {
      const edit = isGrayscale ? { kind } : { kind, settings };
      const { blob, original, ...details } = await editRasterImage(file, edit, controller.signal);
      controller.signal.throwIfAborted();
      setShowOriginal(false);
      setResult({
        ...details,
        url: URL.createObjectURL(blob),
        originalUrl: isGrayscale ? URL.createObjectURL(original) : undefined,
      });
      setStatus("Image prête à télécharger.");
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Retouche annulée." : "");
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de traiter cette image.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className={isGrayscale ? "workspace" : "workspace enhancement-workspace"} aria-labelledby="image-edit-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="image-edit-title">{isGrayscale ? "Choisissez une image à convertir" : "Choisissez une image à améliorer"}</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 25 Mo et 16 millions de pixels maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          chooseFile(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez une image ici</p>}
          <label className="file-button">
            {file ? "Changer d’image" : "Choisir une image"}
            <input className="sr-only" type="file" accept={rasterImageAccept} disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {file && !isGrayscale && (
          <div className="enhancement-layout">
            <EnhancementPreview file={file} settings={settings} />
            <fieldset className="enhancement-settings" disabled={busy}>
              <legend>Réglages de l’image</legend>
              {controls.map(({ key, label }) => (
                <label key={key} className="enhancement-setting">
                  <span>{label}</span>
                  <span aria-hidden="true">{settings[key]} %</span>
                  <input type="range" min="0" max="100" step="1" value={settings[key]} aria-valuetext={`${settings[key]} %`}
                    onChange={(event) => updateSetting(key, event.currentTarget.valueAsNumber)} />
                </label>
              ))}
            </fieldset>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button"
            disabled={!file || busy || (!isGrayscale && !settings.sharpness && !settings.contrast)}
            onClick={() => void apply()}>{isGrayscale ? "Convertir en noir et blanc" : "Appliquer les réglages"}</button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {result && (
          <section className="image-conversion-result" aria-labelledby="enhance-result-title">
            <h3 id="enhance-result-title">{isGrayscale ? "Comparer l’original et le résultat" : "Image prête à télécharger"}</h3>
            {isGrayscale ? (
              <>
                <div className="enhancement-comparison" role="group" aria-label="Image à afficher">
                  <button type="button" className="cancel-button" aria-pressed={showOriginal} onClick={() => setShowOriginal(true)}>Avant</button>
                  <button type="button" className="cancel-button" aria-pressed={!showOriginal} onClick={() => setShowOriginal(false)}>Après</button>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element -- Both images are local object URLs. */}
                <img className="transparent-preview" src={showOriginal ? result.originalUrl : result.url}
                  alt={showOriginal ? "Image originale" : "Image en noir et blanc"} width={result.width} height={result.height} />
              </>
            ) : <p className="muted">{result.width} × {result.height} px</p>}
            <a className="download-button" href={result.url} download={result.name}>
              {isGrayscale ? "Télécharger l’image en noir et blanc" : "Télécharger l’image améliorée"}
            </a>
          </section>
        )}
      </div>
    </section>
  );
}
