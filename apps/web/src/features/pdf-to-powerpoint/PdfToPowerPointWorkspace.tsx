"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import { PdfSlidePreview } from "./PdfSlidePreview";
import type { convertPdfToPowerPoint, PowerPointMode } from "./convert-pdf-to-powerpoint";

type Result = Awaited<ReturnType<typeof convertPdfToPowerPoint>>;

const modes = [
  { id: "text", label: "Texte modifiable", help: "Recrée les zones de texte avec leurs principaux styles. Les images et les éléments graphiques sont disponibles en mode Pages en images." },
  { id: "visual", label: "Pages en images", help: "Conserve l’apparence de chaque page, y compris les scans. Le texte fait partie de l’image." },
] as const;

export function PdfToPowerPointWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<PowerPointMode>("text");
  const [result, setResult] = useState<Result | null>(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const source = files[0];
    setFile(source);
    void convert(source, mode);
  }

  async function convert(source: File, selectedMode: PowerPointMode) {
    const controller = new AbortController();
    active.current = controller;
    setError("");
    setResult(null);
    setIndex(0);
    setBusy(true);
    setStatus("Lecture du PDF…");
    try {
      const { convertPdfToPowerPoint } = await import("./convert-pdf-to-powerpoint");
      const output = await convertPdfToPowerPoint(source, selectedMode, controller.signal, (page, total) => {
        setStatus(`Préparation de la page ${page} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      setResult(output);
      const count = output.slides.length;
      setStatus(output.blob ? `Présentation prête · ${count} diapositive${count === 1 ? "" : "s"}.`
        : "Aucun texte sélectionnable trouvé. Le mode Pages en images permet de convertir ce PDF.");
    } catch (reason) {
      if (workspace.current) {
        setStatus(controller.signal.aborted ? "Conversion annulée." : "");
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Impossible de convertir ce PDF.");
        }
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  function changeMode(next: PowerPointMode) {
    if (active.current || mode === next) return;
    setMode(next);
    if (file) void convert(file, next);
  }

  const blob = result?.blob;
  return (
    <section className="workspace" aria-labelledby="pdf-to-powerpoint-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="pdf-to-powerpoint-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {file ? <p className="loaded-document">{file.name}</p> : <p>Déposez un PDF ici</p>}
          <label className="file-button">
            {file ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept=".pdf,application/pdf" disabled={busy} onChange={(event) => {
              void load(event.currentTarget.files);
              event.currentTarget.value = "";
            }} />
          </label>
        </div>
        <fieldset className="compression-modes" disabled={busy}>
          <legend>Dans la présentation</legend>
          {modes.map(({ id, label, help }) => (
            <Fragment key={id}>
              <label>
                <input type="radio" name="powerpoint-mode" checked={mode === id}
                  onChange={() => changeMode(id)} aria-describedby={`powerpoint-help-${id}`} />
                <span>{label}</span>
              </label>
              <p id={`powerpoint-help-${id}`}>{help}</p>
            </Fragment>
          ))}
        </fieldset>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        {blob && file && result && (
          <>
            <PdfSlidePreview slides={result.slides} index={index} onChange={setIndex} />
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" onClick={() => {
                const basename = file.name.replace(/\.pdf$/i, "").slice(0, 130) || "presentation";
                downloadBlob(blob, `${basename}.pptx`);
              }}>Télécharger la présentation PowerPoint</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
