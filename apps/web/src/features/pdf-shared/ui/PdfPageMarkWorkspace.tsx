"use client";

import { numberPdfTool, watermarkPdfTool } from "@easytools/tool-manifest";
import { useEffect, useMemo, useRef, useState } from "react";

import type { MergedPdfForNumbering } from "../../number-pdf/domain/merged-page-source";
import { maxPageMasks, type PageMaskBounds } from "../../number-pdf/domain/page-mask";
import { pageMaskPresets } from "../../number-pdf/domain/page-mask-presets";
import { getPageNumberLayout, isValidStartingNumber, maxStartingNumber, type PageNumberPosition } from "../../number-pdf/domain/page-number-layout";
import { PageMaskDrawing, PageMaskEditor, PageMaskOverlay, type PageMaskDraft } from "../../number-pdf/ui/PageMaskEditor";
import { MAX_PAGE_SELECTION_LENGTH, parsePageSelection } from "../../remove-pdf/domain/page-selection";
import { openPdfPreview, type PdfPreview, type PdfPreviewPage } from "../../sign-pdf/infrastructure/pdf-preview";
import { getWatermarkBox, type WatermarkPosition } from "../../watermark-pdf/domain/watermark-placement";
import { inspectNumberPdfInWorker, inspectWatermarkPdfInWorker, numberPdfInWorker, watermarkPdfInWorker } from "../../watermark-pdf/infrastructure/WorkerPdfWatermarkEngine";
import { createWatermarkRaster, encodeWatermark } from "../../watermark-pdf/ui/watermark-raster";
import { downloadBlob } from "../download-blob";

const positions = [
  ["center", "Au centre"],
  ["top-left", "En haut à gauche"],
  ["top-right", "En haut à droite"],
  ["bottom-left", "En bas à gauche"],
  ["bottom-right", "En bas à droite"],
] as const;

const numberPositions = [
  ["bottom-center", "En bas au centre"],
  ["bottom-left", "En bas à gauche"],
  ["bottom-right", "En bas à droite"],
  ["top-center", "En haut au centre"],
  ["top-left", "En haut à gauche"],
  ["top-right", "En haut à droite"],
] as const;

interface DocumentView {
  readonly file: File;
  readonly count: number;
  readonly preview: PdfPreview;
}

async function loadDocumentView(file: File, numbering: boolean, signal: AbortSignal): Promise<DocumentView> {
  const inspect = numbering ? inspectNumberPdfInWorker : inspectWatermarkPdfInWorker;
  const count = await inspect(file, signal);
  const preview = await openPdfPreview(file, signal);
  if (signal.aborted) {
    preview.close();
    signal.throwIfAborted();
  }
  return { file, count, preview };
}

function pageRange(first: number, last: number): string {
  return first === last ? String(first) : `${first}-${last}`;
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

interface PdfPageMarkWorkspaceProps {
  readonly mode: "watermark" | "number";
  readonly mergedPdf?: MergedPdfForNumbering;
}

export function PdfPageMarkWorkspace({ mode, mergedPdf }: PdfPageMarkWorkspaceProps) {
  const numbering = mode === "number";
  const tool = numbering ? numberPdfTool : watermarkPdfTool;
  const [documentView, setDocumentView] = useState<DocumentView | null>(null);
  const [page, setPage] = useState(1);
  const [view, setView] = useState<PdfPreviewPage | null>(null);
  const [text, setText] = useState("BROUILLON");
  const [position, setPosition] = useState<WatermarkPosition>("center");
  const [numberPosition, setNumberPosition] = useState<PageNumberPosition>("bottom-center");
  const [startingNumber, setStartingNumber] = useState("1");
  const [maskDrafts, setMaskDrafts] = useState<readonly PageMaskDraft[]>([]);
  const [drawingMask, setDrawingMask] = useState(false);
  const [angle, setAngle] = useState(-30);
  const [opacity, setOpacity] = useState(30);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [selection, setSelection] = useState("");
  const [busy, setBusy] = useState(Boolean(mergedPdf));
  const [status, setStatus] = useState(mergedPdf ? "Lecture du PDF fusionné…" : "");
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const active = useRef<AbortController | null>(null);
  const previewTools = useRef<HTMLElement>(null);
  const nextMaskId = useRef(0);
  const hasDocument = documentView !== null;
  const raster = useMemo(() => hasDocument && !numbering ? createWatermarkRaster(text, angle) : null,
    [hasDocument, numbering, text, angle]);
  const parsed = documentView && selectedOnly && selection.trim()
    ? parsePageSelection(selection, documentView.count, "extract")
    : null;
  const pages = selectedOnly ? parsed?.pages ?? [] : Array.from({ length: documentView?.count ?? 0 }, (_, i) => i + 1);
  const pageIndex = pages.indexOf(page);
  const previewSize = view && visiblePageSize(view);
  const box = previewSize && raster && pageIndex >= 0
    ? getWatermarkBox(previewSize, raster, position)
    : null;
  const start = Number(startingNumber);
  const validStart = isValidStartingNumber(start);
  const numberLayout = numbering && previewSize && pageIndex >= 0 && validStart
    ? getPageNumberLayout(previewSize, numberPosition) : null;
  const masks = documentView ? maskDrafts.map((mask) => ({
    ...mask,
    ...(mask.selection.trim() ? parsePageSelection(mask.selection, documentView.count, "extract")
      : { pages: [], error: "Indiquez les pages à masquer." }),
  })) : [];
  const canPrepare = Boolean(documentView && view && pages.length
    && (numbering ? validStart && !drawingMask && masks.every((mask) => mask.pages.length > 0) : raster));
  const sources = documentView?.file === mergedPdf?.file ? mergedPdf?.sources : undefined;
  const sourceIndex = sources?.findIndex(({ firstPage, lastPage }) => page >= firstPage && page <= lastPage) ?? -1;
  const currentSource = sources?.[sourceIndex];

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (!mergedPdf) return;
    const controller = new AbortController();
    active.current = controller;
    void loadDocumentView(mergedPdf.file, true, controller.signal).then((loaded) => {
      if (controller.signal.aborted) {
        loaded.preview.close();
        return;
      }
      setDocumentView(loaded);
      setStatus("");
    }).catch((reason: unknown) => {
      if (active.current !== controller) return;
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Impossible d’ouvrir le PDF fusionné.");
      setStatus(controller.signal.aborted ? "Opération annulée." : "");
    }).finally(() => {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    });
    return () => {
      active.current = null;
      controller.abort();
    };
  }, [mergedPdf]);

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
    if (files.length > tool.limits.maxFiles) {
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
    setMaskDrafts([]);
    setDrawingMask(false);
    void run("Lecture du PDF…", async (signal) => {
      setDocumentView(await loadDocumentView(file, numbering, signal));
      setStatus("");
    });
  }

  function invalidate(): void {
    setDownloadUrl(null);
    setError("");
    setStatus("");
  }

  function addMask(bounds: PageMaskBounds, applyToAll = false, sourcePreset?: PageMaskDraft["sourcePreset"]): void {
    if (maskDrafts.length >= maxPageMasks || !view || busy) return;
    const selection = currentSource ? pageRange(currentSource.firstPage, currentSource.lastPage)
      : applyToAll && documentView ? pageRange(1, documentView.count) : String(page);
    const mask = { id: nextMaskId.current++, bounds, selection, sourcePreset };
    setMaskDrafts((existing) => [...existing, mask]);
    setDrawingMask(false);
    invalidate();
    if (!sourcePreset) setStatus(`Zone ajoutée · pages à masquer ${selection}.`);
  }

  function showPage(nextPage: number): void {
    if (page === nextPage) return;
    setPage(nextPage);
    setView(null);
    setPreviewError("");
    setDrawingMask(false);
  }

  function removeMask(id: number): void {
    setMaskDrafts((existing) => existing.filter((mask) => mask.id !== id));
    invalidate();
  }

  const outputName = documentView
    ? `${documentView.file.name.replace(/\.pdf$/i, "").slice(0, 170) || "document"}-${numbering ? "numerote" : "filigrane"}.pdf`
    : "";

  function preparePdf(): void {
    if (!documentView || !canPrepare) return;
    const { file } = documentView;
    async function prepareWatermark(signal: AbortSignal) {
      if (!raster) throw new Error("Saisissez le texte du filigrane.");
      const png = await encodeWatermark(raster);
      signal.throwIfAborted();
      return watermarkPdfInWorker(file, png, { pages, position, opacity: opacity / 100 }, signal);
    }
    void run(numbering ? "Numérotation des pages…" : "Ajout du filigrane…", async (signal) => {
      const result = numbering
        ? await numberPdfInWorker(file, {
          pages, position: numberPosition, start,
          masks: masks.map(({ bounds, pages }) => ({ bounds, pages })),
        }, signal)
        : await prepareWatermark(signal);
      signal.throwIfAborted();
      const blob = new Blob([result], { type: "application/pdf" });
      if (mergedPdf) {
        downloadBlob(blob, outputName);
        setStatus("PDF téléchargé.");
        return;
      }
      setDownloadUrl(URL.createObjectURL(blob));
      const plural = pages.length === 1 ? "" : "s";
      const change = numbering ? `numérotée${plural}` : "avec filigrane";
      setStatus(`PDF prêt à télécharger · ${pages.length} page${plural} ${change}.`);
    });
  }

  const numberSettings = (
    <>
      <label className="sign-name">
        Numéro de départ
        <input type="number" min={1} max={maxStartingNumber} step={1} value={startingNumber}
          aria-invalid={!validStart}
          aria-describedby={!validStart ? "starting-number-error" : undefined}
          onChange={(event) => {
            setStartingNumber(event.currentTarget.value);
            invalidate();
          }} />
      </label>
      {!validStart && <p className="error-panel" id="starting-number-error">
        Saisissez un entier entre 1 et {maxStartingNumber}.
      </p>}
      <label className="sign-page">
        Position
        <select value={numberPosition} onChange={(event) => {
          setNumberPosition(event.currentTarget.value as PageNumberPosition);
          invalidate();
        }}>
          {numberPositions.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
      </label>
    </>
  );
  const pageScope = (
    <>
      <fieldset className="watermark-pages">
        <legend>Appliquer à</legend>
        <label><input name="page-mark-pages" type="radio" checked={!selectedOnly} onChange={() => {
          setSelectedOnly(false);
          invalidate();
        }} /> Toutes les pages</label>
        <label><input name="page-mark-pages" type="radio" checked={selectedOnly} onChange={() => {
          setSelectedOnly(true);
          invalidate();
        }} /> Pages sélectionnées</label>
      </fieldset>
      {selectedOnly && (
        <label className="sign-name">
          {numbering ? "Pages à numéroter" : "Pages à marquer"}
          <input type="text" maxLength={MAX_PAGE_SELECTION_LENGTH} placeholder="1, 4-6" value={selection}
            aria-invalid={Boolean(parsed?.error)}
            aria-describedby={parsed?.error ? "page-mark-selection-error" : undefined}
            onChange={(event) => {
              setSelection(event.currentTarget.value);
              invalidate();
            }} />
        </label>
      )}
      {parsed?.error && <p id="page-mark-selection-error" className="error-panel">{parsed.error}</p>}
      {numbering && selectedOnly && <p className="muted watermark-preview-note">
        Seules les pages sélectionnées reçoivent un numéro. La numérotation suit leur ordre dans le PDF.
      </p>}
    </>
  );
  const feedback = (
    <>
      {error && <p className="error-panel" role="alert">{error}</p>}
      <p className="status" role="status">{status}</p>
      <div className="primary-actions">
        <button type="button" className="merge-button" disabled={!canPrepare || busy} onClick={preparePdf}>
          {mergedPdf ? "Télécharger le PDF final" : "Préparer le PDF"}
        </button>
        {busy && <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>}
      </div>
    </>
  );
  const maskEditor = documentView && (
    <PageMaskEditor masks={masks.filter(({ sourcePreset }) => !sourcePreset || sourcePreset.firstPage === currentSource?.firstPage)}
      pageCount={documentView.count} drawing={drawingMask} previewReady={Boolean(view)}
      onDraw={() => {
        setDrawingMask(true);
        previewTools.current?.scrollIntoView({ block: "start" });
      }}
      onAdd={() => addMask({ left: 870, top: 935, right: 990, bottom: 990 })}
      onPreset={mergedPdf ? undefined : (bounds) => addMask(bounds, true)}
      onChange={(updated) => {
        setMaskDrafts((existing) => existing.map((mask) => mask.id === updated.id ? updated : mask));
        invalidate();
      }}
      onRemove={removeMask} />
  );
  const mergedSettings = sources && currentSource && (
    <div className="merged-page-controls">
      <fieldset className="sign-editor watermark-controls" disabled={busy}>
        <legend>Que veux-tu masquer ?</legend>
        <label className="sign-page">
          Fichier à nettoyer
          <select value={sourceIndex} onChange={(event) => showPage(sources[Number(event.currentTarget.value)].firstPage)}>
            {sources.map((source, index) => (
              <option key={source.firstPage} value={index}>
                {source.name} · {source.firstPage === source.lastPage ? "page" : "pages"} {pageRange(source.firstPage, source.lastPage)}
              </option>
            ))}
          </select>
        </label>
        <div className="merge-mask-options">
          {pageMaskPresets.map(({ id, label, bounds }) => {
            const mask = maskDrafts.find(({ sourcePreset }) =>
              sourcePreset?.firstPage === currentSource.firstPage && sourcePreset.id === id);
            return (
              <label key={id}>
                <input type="checkbox" checked={Boolean(mask)}
                  disabled={!mask && (!view || drawingMask || maskDrafts.length >= maxPageMasks)}
                  onChange={() => {
                    if (mask) removeMask(mask.id);
                    else addMask(bounds, false, { firstPage: currentSource.firstPage, id });
                  }} />
                {label}
              </label>
            );
          })}
        </div>
        <p className="muted merged-page-note">Les zones cochées sont recouvertes de blanc sur tout le fichier choisi.</p>
        <details className="merged-page-details" open={!validStart || masks.some((mask) => mask.error) || undefined}>
          <summary>Affiner les zones ou la numérotation</summary>
          <div className="merged-page-extra">
            {maskEditor}
            {numberSettings}
            {pageScope}
          </div>
        </details>
      </fieldset>
      {!selectedOnly && validStart && (
        <p className="muted merged-page-note">
          Numérotation de {start} à {start + pages.length - 1} · {numberPositions.find(([value]) => value === numberPosition)?.[1].toLowerCase()}
        </p>
      )}
      {feedback}
    </div>
  );

  return (
    <section className="workspace sign-workspace" aria-labelledby="page-mark-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="page-mark-workspace-title">{mergedPdf ? "Masquer et numéroter le PDF fusionné" : "Choisissez votre PDF"}</h2>
        {!mergedPdf && <>
          <p className="workspace-intro">{tool.limits.maxPages} pages et 25 Mo maximum.</p>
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
        </>}
        {documentView && (
          <div className="sign-layout">
            {mergedPdf ? mergedSettings : (
              <fieldset className="sign-editor watermark-controls" disabled={busy}>
                <legend>{numbering ? "Réglages de numérotation" : "Réglages du filigrane"}</legend>
                {numbering ? numberSettings : (
                  <>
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
                  </>
                )}
                {pageScope}
                {numbering && maskEditor}
              </fieldset>
            )}
            <section ref={previewTools} className="sign-placement" aria-labelledby="page-mark-preview-title">
              <h3 id="page-mark-preview-title">Aperçu du résultat</h3>
              <label className="sign-page">
                Page de l’aperçu
                <select value={page} disabled={busy} onChange={(event) => showPage(Number(event.currentTarget.value))}>
                  {Array.from({ length: documentView.count }, (_, index) => (
                    <option key={index + 1} value={index + 1}>Page {index + 1} sur {documentView.count}</option>
                  ))}
                </select>
              </label>
              {!view && !previewError && <p className="muted">Chargement de l’aperçu…</p>}
              {previewError && <p className="error-panel" role="alert">{previewError}</p>}
              {view && selectedOnly && pages.length > 0 && !pages.includes(page)
                && <p className="muted watermark-preview-note">Cette page ne fait pas partie de la sélection.</p>}
              {drawingMask && (
                <div className="page-mask-instructions">
                  <p>Glissez d’un coin à l’autre autour de la zone à masquer.</p>
                  <button className="sign-apply" type="button" onClick={() => setDrawingMask(false)}>
                    Annuler le tracé
                  </button>
                </div>
              )}
              <div className={numbering ? "sign-paper watermark-paper page-number-paper" : "sign-paper watermark-paper"}
                data-preview-ready={Boolean(view)} hidden={!view}>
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
                {view && masks.filter((mask) => mask.pages.includes(page))
                  .map((mask) => <PageMaskOverlay key={mask.id} bounds={mask.bounds} />)}
                {numberLayout && previewSize && (
                  <span className="page-number-overlay" style={{
                    left: `${numberLayout.x / previewSize.width * 100}%`,
                    top: `${numberLayout.y / previewSize.height * 100}%`,
                    fontSize: `${numberLayout.size / previewSize.width * 100}cqw`,
                    transform: `translate(${-numberLayout.align * 100}%, -.84em)`,
                  }}>{start + pageIndex}</span>
                )}
                {view && drawingMask && <PageMaskDrawing onSave={addMask} />}
              </div>
            </section>
          </div>
        )}
        {(!mergedPdf || !documentView) && feedback}
        {downloadUrl && documentView && (
          <div className="split-results">
            <a className="download-button pdf-download-link" href={downloadUrl}
              download={outputName}>
              {numbering ? "Télécharger le PDF numéroté" : "Télécharger le PDF avec filigrane"}
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
