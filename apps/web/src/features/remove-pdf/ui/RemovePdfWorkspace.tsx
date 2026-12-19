"use client";

import { extractPdfTool, removePdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

import { MAX_PAGE_SELECTION_LENGTH, parsePageSelection } from "../domain/page-selection";
import { extractPagesInWorker, inspectPdfInWorker, removePagesInWorker } from "../infrastructure/WorkerPdfRemoveEngine";

const modes = {
  remove: {
    tool: removePdfTool,
    minPages: 2,
    label: "Pages à supprimer",
    action: "Supprimer les pages",
    pending: "Suppression des pages…",
    singular: "sera supprimée",
    plural: "seront supprimées",
    download: "Télécharger le PDF modifié",
    suffix: "pages-supprimees",
  },
  extract: {
    tool: extractPdfTool,
    minPages: 1,
    label: "Pages à extraire",
    action: "Extraire les pages",
    pending: "Extraction des pages…",
    singular: "sera extraite",
    plural: "seront extraites",
    download: "Télécharger les pages extraites",
    suffix: "pages-extraites",
  },
} as const;

function pageLabel(count: number): string {
  return `${count} page${count > 1 ? "s" : ""}`;
}

export function RemovePdfWorkspace({
  mode = "remove",
  inspect = inspectPdfInWorker,
  remove = removePagesInWorker,
  extract = extractPagesInWorker,
}: {
  readonly mode?: keyof typeof modes;
  readonly inspect?: typeof inspectPdfInWorker;
  readonly remove?: typeof removePagesInWorker;
  readonly extract?: typeof extractPagesInWorker;
} = {}) {
  const copy = modes[mode];
  const [document, setDocument] = useState<{ file: File; pageCount: number } | null>(null);
  const [selection, setSelection] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const parsed = document && selection.trim() ? parsePageSelection(selection, document.pageCount, mode) : null;

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (downloadUrl) return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  async function run(message: string, operation: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus(message);
    setDownloadUrl(null);
    try {
      await operation(controller.signal);
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Opération annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Le traitement du PDF a échoué.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  function chooseFile(files: FileList | null): void {
    if (active.current || !files?.length) return;
    if (files.length > copy.tool.limits.maxFiles) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const file = files[0];
    setDocument(null);
    setSelection("");
    void run("Vérification du PDF…", async (signal) => {
      const pageCount = await inspect(file, signal, mode);
      signal.throwIfAborted();
      setDocument({ file, pageCount });
      setStatus("");
    });
  }

  function applySelection(): void {
    if (!document || !parsed || parsed.error || !parsed.pages.length) return;
    void run(copy.pending, async (signal) => {
      const processPages = mode === "extract" ? extract : remove;
      const bytes = await processPages(document.file, parsed.pages, signal);
      signal.throwIfAborted();
      setDownloadUrl(URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })));
      const outputCount = mode === "extract" ? parsed.pages.length : document.pageCount - parsed.pages.length;
      setStatus(`PDF prêt à télécharger · ${pageLabel(outputCount)}.`);
    });
  }

  return (
    <section className="workspace" aria-labelledby="page-workspace-title" data-ready="false" ref={workspace}>
      <div className="workspace-card">
        <h2 id="page-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">De {copy.minPages} à {copy.tool.limits.maxPages} pages, 25 Mo maximum.</p>
        <div
          className="drop-zone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}
        >
          <p>Déposez un fichier ici</p>
          <label className="file-button">
            Choisir un fichier PDF
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.pdf"
              disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
          </label>
        </div>
        {document && (
          <div className="split-selection">
            <p className="loaded-document">{document.file.name} · {pageLabel(document.pageCount)}</p>
            <label className="remove-selection-label" htmlFor="page-selection">{copy.label}</label>
            <input
              id="page-selection"
              className="remove-selection-input"
              type="text"
              autoComplete="off"
              maxLength={MAX_PAGE_SELECTION_LENGTH}
              value={selection}
              disabled={busy}
              aria-invalid={Boolean(parsed?.error)}
              aria-describedby={parsed?.error ? "remove-selection-help remove-selection-error" : "remove-selection-help"}
              onChange={(event) => {
                setSelection(event.currentTarget.value);
                setDownloadUrl(null);
                setStatus("");
                setError("");
              }}
            />
            <p className="muted" id="remove-selection-help">
              Exemple 2, 5-7. Comptez à partir de la première page du fichier.
            </p>
            {parsed?.error && <p className="error-panel" id="remove-selection-error">{parsed.error}</p>}
            {parsed && !parsed.error && parsed.pages.length > 0 && (
              <p>
                {pageLabel(parsed.pages.length)} sur {document.pageCount} {parsed.pages.length === 1 ? copy.singular : copy.plural}.
                {" "}Sélection · {parsed.pages.join(", ")}.
              </p>
            )}
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={busy || !parsed?.pages.length || Boolean(parsed.error)}
            onClick={applySelection}>
            {copy.action}
          </button>
          {busy && (
            <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>
          )}
        </div>
        {downloadUrl && document && (
          <div className="split-results">
            <a className="download-button pdf-download-link" href={downloadUrl}
              download={`${document.file.name.replace(/\.pdf$/i, "").slice(0, 170) || "document"}-${copy.suffix}.pdf`}>
              {copy.download}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
