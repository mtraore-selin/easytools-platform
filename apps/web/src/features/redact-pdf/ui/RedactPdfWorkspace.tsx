"use client";

import { useEffect, useRef, useState } from "react";

import { maxPageMasks, type PageMaskBounds } from "../../number-pdf/domain/page-mask";
import { PageMaskDrawing, PageMaskEditor, PageMaskOverlay, type PageMaskDraft } from "../../number-pdf/ui/PageMaskEditor";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { parsePageSelection } from "../../remove-pdf/domain/page-selection";
import { openPdfPreview, type PdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { inspectRedactionPdfInWorker } from "../../watermark-pdf/infrastructure/WorkerPdfWatermarkEngine";
import { redactPdf } from "../infrastructure/redact-pdf";

export function RedactPdfWorkspace() {
  const [document, setDocument] = useState<{ file: File; preview: PdfPreview } | null>(null);
  const [page, setPage] = useState(1);
  const [previewReady, setPreviewReady] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [drafts, setDrafts] = useState<readonly PageMaskDraft[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [firstCorner, setFirstCorner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const instructions = useRef<HTMLDivElement>(null);
  const nextId = useRef(0);
  const pageCount = document?.preview.pageCount ?? 0;
  const masks = drafts.map((draft) => ({
    ...draft,
    ...(draft.selection.trim() ? parsePageSelection(draft.selection, pageCount, "extract")
      : { pages: [], error: "Indiquez les pages à caviarder." }),
  }));
  const canExport = Boolean(document && previewReady && !busy && !drawing && masks.length && masks.every((mask) => mask.pages.length));

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    const preview = document?.preview;
    if (preview) return () => preview.close();
  }, [document]);

  useEffect(() => {
    if (drawing) instructions.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [drawing]);

  useEffect(() => {
    if (!document || !canvas.current) return;
    const controller = new AbortController();
    void document.preview.render(page, canvas.current, controller.signal).then(() => {
      if (!controller.signal.aborted) setPreviewReady(true);
    }).catch(() => {
      if (!controller.signal.aborted) setPreviewError(true);
    });
    return () => controller.abort();
  }, [document, page]);

  async function run(message: string, operation: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus(message);
    try {
      await operation(controller.signal);
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Opération annulée." : "");
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Le traitement a échoué.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  function chooseFile(files: FileList | null): void {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const file = files[0];
    setDocument(null);
    setDrafts([]);
    showPage(1);
    void run("Lecture du PDF…", async (signal) => {
      const count = await inspectRedactionPdfInWorker(file, signal);
      const preview = await openPdfPreview(file, signal, "redact");
      if (signal.aborted || preview.pageCount !== count) {
        preview.close();
        signal.throwIfAborted();
        throw new Error("Impossible de confirmer le nombre de pages.");
      }
      setDocument({ file, preview });
      setStatus("");
    });
  }

  function showPage(number: number): void {
    setPage(number);
    setDrawing(false);
    setPreviewReady(false);
    setPreviewError(false);
  }

  function addMask(bounds: PageMaskBounds): void {
    if (!previewReady || active.current || drafts.length >= maxPageMasks) return;
    const next = { id: nextId.current++, bounds, selection: String(page) };
    setDrafts((existing) => [...existing, next]);
    setDrawing(false);
    setError("");
    setStatus(`Zone ajoutée sur la page ${page}.`);
  }

  function exportPdf(): void {
    if (!document || !canExport) return;
    void run("Préparation du PDF caviardé…", async (signal) => {
      const blob = await redactPdf(document.preview, masks, signal, (number, total) => {
        setStatus(`Création de la page ${number} sur ${total}…`);
      });
      signal.throwIfAborted();
      downloadBlob(blob, "document-caviarde.pdf");
      setStatus("Copie caviardée téléchargée.");
    });
  }

  return (
    <section className="workspace sign-workspace redact-workspace" aria-labelledby="redact-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="redact-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
        <div className={document ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {document ? <p className="loaded-document">{document.file.name}</p> : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {document ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {document && (
          <div className="sign-layout">
            <div className="redact-controls">
              <fieldset className="sign-editor watermark-controls" disabled={busy}>
                <legend>Caviardage</legend>
                <PageMaskEditor mode="redact" masks={masks} pageCount={pageCount} drawing={drawing} previewReady={previewReady}
                  onDraw={() => {
                    setFirstCorner(false);
                    setDrawing(true);
                  }}
                  onAdd={() => addMask({ left: 100, top: 100, right: 350, bottom: 160 })}
                  onChange={(updated) => {
                    setDrafts((existing) => existing.map((draft) => draft.id === updated.id ? updated : draft));
                    setError("");
                    setStatus("");
                  }}
                  onRemove={(id) => {
                    setDrafts((existing) => existing.filter((draft) => draft.id !== id));
                    setError("");
                    setStatus("");
                  }} />
              </fieldset>
              <p className="muted">La copie contient des pages en image. Le texte sélectionnable, les liens, les formulaires et les métadonnées d’origine sont retirés.</p>
              <button type="button" className="merge-button redact-download" disabled={!canExport} onClick={exportPdf}>
                Télécharger la copie caviardée
              </button>
            </div>
            <section className="sign-placement" aria-labelledby="redact-preview-title">
              <h3 id="redact-preview-title">Aperçu de la page</h3>
              <label className="sign-page">
                Page à afficher
                <select value={page} disabled={busy} onChange={(event) => showPage(Number(event.currentTarget.value))}>
                  {Array.from({ length: pageCount }, (_, index) => (
                    <option key={index + 1} value={index + 1}>Page {index + 1} sur {pageCount}</option>
                  ))}
                </select>
              </label>
              {drawing && <div className="page-mask-instructions redact-drawing-instructions" ref={instructions}>
                <p role="status">{firstCorner
                  ? "Premier coin placé. Cliquez ou touchez le coin opposé."
                  : "Sur la page, glissez pour dessiner un rectangle ou cliquez sur deux coins opposés."}</p>
                <button className="sign-apply" type="button" onClick={() => setDrawing(false)}>Annuler le tracé</button>
              </div>}
              {!previewReady && !previewError && <p className="muted">Chargement de l’aperçu…</p>}
              {previewError && <p className="error-panel" role="alert">Impossible d’afficher cette page.</p>}
              <div className="sign-paper watermark-paper" hidden={!previewReady}>
                <canvas role="img" aria-label={`Aperçu de la page ${page}`} ref={canvas} />
                {masks.filter((mask) => mask.pages.includes(page))
                  .map((mask) => <PageMaskOverlay key={mask.id} bounds={mask.bounds} />)}
                {drawing && <PageMaskDrawing onSave={addMask} onFirstCorner={() => setFirstCorner(true)} />}
              </div>
            </section>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
      </div>
    </section>
  );
}
