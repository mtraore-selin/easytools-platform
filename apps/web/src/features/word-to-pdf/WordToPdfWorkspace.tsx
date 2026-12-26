"use client";

import { useEffect, useRef, useState } from "react";
import { fitWordPreview, renderPrintableWord, wordFrameHtml } from "./printable-word";

export function WordToPdfWorkspace() {
  const [filename, setFilename] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const preview = useRef<HTMLIFrameElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    const frame = preview.current;
    if (!frame) return;
    if (frame.contentDocument?.getElementById("word-content")) workspace.current?.setAttribute("data-ready", "true");
    const resize = new ResizeObserver(() => fitWordPreview(frame));
    resize.observe(frame);
    return () => {
      resize.disconnect();
      active.current?.abort();
    };
  }, []);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul DOCX à la fois.");
      return;
    }
    const frame = preview.current?.contentDocument;
    if (!frame?.getElementById("word-content")) return;
    const controller = new AbortController();
    active.current = controller;
    const file = files[0];
    setFilename(file.name);
    setBusy(true);
    setReady(false);
    setError("");
    frame.getElementById("word-content")?.replaceChildren();
    try {
      await renderPrintableWord(file, frame, controller.signal);
      controller.signal.throwIfAborted();
      setReady(true);
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible de préparer ce document Word.");
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <>
      <section className="workspace epub-controls" aria-labelledby="word-to-pdf-title" ref={workspace} data-ready="false">
        <div className="workspace-card">
          <h2 id="word-to-pdf-title">Choisissez votre document Word</h2>
          <p className="workspace-intro">Un fichier DOCX de 25 Mo maximum.</p>
          <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            void load(event.dataTransfer.files);
          }}>
            {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un DOCX ici</p>}
            <label className="file-button">
              {filename ? "Changer de document Word" : "Choisir un fichier DOCX"}
              <input className="sr-only" type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy}
                onChange={(event) => {
                  void load(event.currentTarget.files);
                  event.currentTarget.value = "";
                }} />
            </label>
          </div>
          {error && <p className="error-panel" role="alert">{error}</p>}
          <p className="status" role="status">{busy ? "Préparation de l’aperçu…" : ready ? "Aperçu prêt pour l’impression." : ""}</p>
          {ready && (
            <>
              <div className="primary-actions merge-actions">
                <button className="merge-button" type="button" onClick={() => preview.current?.contentWindow?.print()}>
                  Enregistrer en PDF
                </button>
              </div>
              <p className="muted">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p>
            </>
          )}
        </div>
      </section>
      <iframe ref={preview} className="word-print-preview" title="Aperçu du document Word" hidden={!ready}
        sandbox="allow-same-origin allow-modals" srcDoc={wordFrameHtml}
        onLoad={() => workspace.current?.setAttribute("data-ready", "true")} />
    </>
  );
}
