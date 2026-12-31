"use client";

import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import { readSourceFile, sourceFits, sourceFormats } from "./source-formats";

export function DocumentSourceWorkspace({ format = "pdf" }: { format?: "pdf" | "word" | "html-pdf" | "txt-pdf" }) {
  const [filename, setFilename] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [frameReady, setFrameReady] = useState(false);
  const active = useRef(false);
  const preview = useRef<HTMLIFrameElement>(null);
  const deferredSource = useDeferredValue(source);
  const ready = frameReady && !!source.trim() && source === deferredSource && !busy;
  const isWord = format === "word";
  const sourceFormat = sourceFormats[format === "html-pdf" ? "html" : format === "txt-pdf" ? "txt" : "markdown"];
  const documentName = filename.replace(/\.[^.]+$/, "").trim() || `Document ${sourceFormat.name}`;

  const attachPreview = useCallback((frame: HTMLIFrameElement | null) => {
    preview.current = frame;
    if (frame?.contentDocument?.getElementById(sourceFormat.targetId)) setFrameReady(true);
  }, [sourceFormat.targetId]);

  useEffect(() => {
    const target = preview.current?.contentDocument?.getElementById(sourceFormat.targetId);
    if (target) {
      target.ownerDocument.title = documentName;
      if (deferredSource.trim()) sourceFormat.render(deferredSource, target);
      else target.innerHTML = '<span class="empty-preview">Votre document apparaîtra ici.</span>';
    }
  }, [deferredSource, documentName, frameReady, sourceFormat]);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length !== 1) {
      setError("Choisissez un seul fichier à la fois.");
      return;
    }
    active.current = true;
    setBusy(true);
    setError("");
    try {
      const file = files[0];
      setSource(await readSourceFile(file, sourceFormat));
      setFilename(file.name);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de lire ce fichier.");
    } finally {
      setBusy(false);
      active.current = false;
    }
  }

  async function downloadWord() {
    if (!ready || active.current) return;
    active.current = true;
    setBusy(true);
    setError("");
    try {
      const { createMarkdownWordDocument } = await import("../markdown-to-word/markdown-word-document");
      downloadBlob(createMarkdownWordDocument(source), `${documentName}.docx`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impossible de créer le document Word.");
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="source-workspace-title" data-ready={frameReady}>
      <div className="workspace-card">
        <h2 id="source-workspace-title">Préparez votre document</h2>
        <div className="source-layout">
          <div className="source-editor">
            <label htmlFor="document-source" className="source-label">{sourceFormat.editorLabel}</label>
            <div className="source-import" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
              event.preventDefault();
              void load(event.dataTransfer.files);
            }}>
              <label className="file-button">
                Importer un fichier
                <input className="sr-only" type="file" accept={sourceFormat.accept}
                  aria-describedby="source-formats" disabled={busy} onChange={(event) => {
                    void load(event.currentTarget.files);
                    event.currentTarget.value = "";
                  }} />
              </label>
              <p id="source-formats" className="muted">{sourceFormat.fileLabel} · {sourceFormat.sizeLabel} maximum · UTF-8</p>
            </div>
            {filename && <p className="loaded-document source-filename" role="status">{filename}</p>}
            <textarea id="document-source" placeholder={`Collez ou saisissez votre ${sourceFormat.name} ici…`} value={source} disabled={busy}
              onChange={(event) => {
                const next = event.target.value;
                if (!sourceFits(next, sourceFormat)) {
                  setError(`Le document dépasse ${sourceFormat.sizeLabel}.`);
                  return;
                }
                setError("");
                setSource(next);
              }} />
            {error && <p className="error-panel" role="alert">{error}</p>}
          </div>
          <div className="source-preview">
            <h3 className="source-label">{isWord ? "Aperçu du contenu" : "Aperçu du PDF"}</h3>
            <p className="muted">{sourceFormat.previewHint}</p>
            <iframe ref={attachPreview} className="source-print-preview" title={`Aperçu du ${sourceFormat.name}`}
              sandbox="allow-same-origin allow-modals" srcDoc={sourceFormat.frame}
              onLoad={(event) => attachPreview(event.currentTarget)} />
          </div>
        </div>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={!ready}
            onClick={isWord ? () => void downloadWord() : () => preview.current?.contentWindow?.print()}>
            {isWord ? "Télécharger le document Word" : "Enregistrer en PDF"}
          </button>
        </div>
        {!isWord && <p className="muted">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p>}
      </div>
    </section>
  );
}
