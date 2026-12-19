"use client";

import { watermarkPdfTool } from "@easytools/tool-manifest";
import { useEffect, useMemo, useRef, useState } from "react";

import { MAX_PAGE_SELECTION_LENGTH, parsePageSelection } from "../../remove-pdf/domain/page-selection";
import { openPdfPreview, type PdfPreview, type PdfPreviewPage } from "../../sign-pdf/infrastructure/pdf-preview";
import { getWatermarkBox, type WatermarkPosition } from "../domain/watermark-placement";
import { inspectWatermarkPdfInWorker, watermarkPdfInWorker } from "../infrastructure/WorkerPdfWatermarkEngine";
import { createWatermarkRaster, encodeWatermark } from "./watermark-raster";

const positions = [
  ["center", "Au centre"],
  ["top-left", "En haut à gauche"],
  ["top-right", "En haut à droite"],
  ["bottom-left", "En bas à gauche"],
  ["bottom-right", "En bas à droite"],
] as const;

interface DocumentView {
  readonly file: File;
  readonly count: number;
  readonly preview: PdfPreview;
}

function visiblePageSize(view: PdfPreviewPage) {
  const [x, y] = view.convertToPdfPoint(0, 0);
  const [rightX, rightY] = view.convertToPdfPoint(view.width, 0);
  const [bottomX, bottomY] = view.convertToPdfPoint(0, view.height);
  return {
    width: Math.hypot(rightX - x, rightY - y),
    height: Math.hypot(bottomX - x, bottomY - y),
  };
}

export function WatermarkPdfWorkspace() {
  const [documentView, setDocumentView] = useState<DocumentView | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<PdfPreviewPage | null>(null);
  const [text, setText] = useState("BROUILLON");
  const [position, setPosition] = useState<WatermarkPosition>("center");
  const [angle, setAngle] = useState(-30);
  const [opacity, setOpacity] = useState(30);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [selection, setSelection] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<AbortController | null>(null);
  const hasDocument = documentView !== null;
  const raster = useMemo(() => hasDocument ? createWatermarkRaster(text, angle) : null, [hasDocument, text, angle]);
  const parsed = documentView && selectedOnly && selection.trim()
    ? parsePageSelection(selection, documentView.count, "extract")
    : null;
  const pages = selectedOnly ? parsed?.pages ?? [] : Array.from({ length: documentView?.count ?? 0 }, (_, i) => i + 1);
  const box = view && raster && pages.includes(page)
    ? getWatermarkBox(visiblePageSize(view), raster, position)
    : null;

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (downloadUrl) return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  useEffect(() => {
    const preview = documentView?.preview;
    if (preview) return () => preview.close();
  }, [documentView]);

  useEffect(() => {
    if (!documentView || !canvas.current) return;
    const controller = new AbortController();
    void documentView.preview.render(page, canvas.current, controller.signal).then((rendered) => {
      if (!controller.signal.aborted) setView(rendered);
    }).catch(() => {
      if (!controller.signal.aborted) setPreviewError("Impossible d’afficher cette page. Essayez une autre page.");
    });
    return () => controller.abort();
  }, [documentView, page]);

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
    if (files.length > watermarkPdfTool.limits.maxFiles) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const file = files[0];
    setDocumentView(null);
    setView(null);
    setPreviewError("");
    setPage(1);
    setSelectedOnly(false);
    setSelection("");
    void run("Lecture du PDF…", async (signal) => {
      const count = await inspectWatermarkPdfInWorker(file, signal);
      const preview = await openPdfPreview(file, signal);
      if (signal.aborted) {
        preview.close();
        signal.throwIfAborted();
      }
      setDocumentView({ file, count, preview });
      setStatus("");
    });
  }

  function invalidate(): void {
    setDownloadUrl(null);
    setError("");
    setStatus("");
  }

  function preparePdf(): void {
    if (!documentView || !raster || !view || !pages.length) return;
    void run("Ajout du filigrane…", async (signal) => {
      const png = await encodeWatermark(raster);
      signal.throwIfAborted();
      const result = await watermarkPdfInWorker(documentView.file, png, { pages, position, opacity: opacity / 100 }, signal);
      signal.throwIfAborted();
      setDownloadUrl(URL.createObjectURL(new Blob([result], { type: "application/pdf" })));
      setStatus(`PDF prêt à télécharger · ${pages.length} page${pages.length === 1 ? "" : "s"} avec filigrane.`);
    });
  }

  return (
    <section className="workspace sign-workspace" aria-labelledby="watermark-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="watermark-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">{watermarkPdfTool.limits.maxPages} pages et 25 Mo maximum.</p>
        <div className={documentView ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {documentView ? <p className="loaded-document">{documentView.file.name}</p> : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {documentView ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {documentView && (
          <div className="sign-layout">
            <fieldset className="sign-editor watermark-controls" disabled={busy}>
              <legend>Réglages du filigrane</legend>
              <label className="sign-name">
                Texte du filigrane
                <input type="text" maxLength={80} value={text} onChange={(event) => {
                  setText(event.currentTarget.value);
                  invalidate();
                }} />
              </label>
              <label className="sign-page">
                Position
                <select value={position} onChange={(event) => {
                  setPosition(event.currentTarget.value as WatermarkPosition);
                  invalidate();
                }}>
                  {positions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </select>
              </label>
              <div className="sign-sliders">
                <label htmlFor="watermark-angle">Inclinaison</label>
                <div className="watermark-range">
                  <input id="watermark-angle" type="range" min={-60} max={60} step={5} value={angle}
                    aria-valuetext={`${angle}°`} onChange={(event) => {
                      setAngle(event.currentTarget.valueAsNumber);
                      invalidate();
                    }} />
                  <span aria-hidden="true">{angle}°</span>
                </div>
                <label htmlFor="watermark-opacity">Opacité</label>
                <div className="watermark-range">
                  <input id="watermark-opacity" type="range" min={10} max={80} step={5} value={opacity}
                    aria-valuetext={`${opacity} %`} onChange={(event) => {
                      setOpacity(event.currentTarget.valueAsNumber);
                      invalidate();
                    }} />
                  <span aria-hidden="true">{opacity} %</span>
                </div>
              </div>
              <fieldset className="watermark-pages">
                <legend>Appliquer à</legend>
                <label><input name="watermark-pages" type="radio" checked={!selectedOnly} onChange={() => {
                  setSelectedOnly(false);
                  invalidate();
                }} /> Toutes les pages</label>
                <label><input name="watermark-pages" type="radio" checked={selectedOnly} onChange={() => {
                  setSelectedOnly(true);
                  invalidate();
                }} /> Pages sélectionnées</label>
              </fieldset>
              {selectedOnly && (
                <label className="sign-name">
                  Pages à marquer
                  <input type="text" maxLength={MAX_PAGE_SELECTION_LENGTH} placeholder="1, 4-6" value={selection}
                    aria-invalid={Boolean(parsed?.error)}
                    aria-describedby={parsed?.error ? "watermark-selection-error" : undefined}
                    onChange={(event) => {
                      setSelection(event.currentTarget.value);
                      invalidate();
                    }} />
                </label>
              )}
              {parsed?.error && <p id="watermark-selection-error" className="error-panel">{parsed.error}</p>}
            </fieldset>
            <section className="sign-placement" aria-labelledby="watermark-preview-title">
              <h3 id="watermark-preview-title">Aperçu du résultat</h3>
              <label className="sign-page">
                Page de l’aperçu
                <select value={page} disabled={busy} onChange={(event) => {
                  setPage(Number(event.currentTarget.value));
                  setView(null);
                  setPreviewError("");
                }}>
                  {Array.from({ length: documentView.count }, (_, index) => (
                    <option key={index + 1} value={index + 1}>Page {index + 1} sur {documentView.count}</option>
                  ))}
                </select>
              </label>
              {!view && !previewError && <p className="muted">Chargement de l’aperçu…</p>}
              {previewError && <p className="error-panel" role="alert">{previewError}</p>}
              {view && selectedOnly && pages.length > 0 && !pages.includes(page)
                && <p className="muted watermark-preview-note">Cette page ne fait pas partie de la sélection.</p>}
              <div className="sign-paper watermark-paper" data-preview-ready={Boolean(view)} hidden={!view}>
                <canvas ref={canvas} aria-label={`Aperçu de la page ${page}`} role="img" />
                {box && raster && (
                  <span className="sign-overlay watermark-overlay" data-watermark-overlay aria-hidden="true" style={{
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.width * 100}%`,
                    height: `${box.height * 100}%`,
                    opacity: opacity / 100,
                    backgroundImage: `url("${raster.url}")`,
                  }} />
                )}
              </div>
            </section>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={!view || !raster || !pages.length || busy}
            onClick={preparePdf}>Préparer le PDF</button>
          {busy && <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {downloadUrl && documentView && (
          <div className="split-results">
            <a className="download-button pdf-download-link" href={downloadUrl}
              download={`${documentView.file.name.replace(/\.pdf$/i, "").slice(0, 170) || "document"}-filigrane.pdf`}>
              Télécharger le PDF avec filigrane
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
