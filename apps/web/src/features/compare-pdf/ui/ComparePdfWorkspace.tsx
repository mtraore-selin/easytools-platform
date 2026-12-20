"use client";

import { useEffect, useRef, useState } from "react";

import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { differenceLabels, type PageDifference } from "../domain/page-differences";
import { comparePdfPage, scanPdfDifferences, type PdfComparison } from "../infrastructure/compare-pdf-pages";

const sides = ["PDF original", "PDF révisé"] as const;

interface ComparisonResult extends PdfComparison {
  readonly differences: readonly PageDifference[];
}

export function ComparePdfWorkspace() {
  const [files, setFiles] = useState<[File | null, File | null]>([null, null]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<PageDifference | null>(null);
  const [highlight, setHighlight] = useState(true);
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const originalCanvas = useRef<HTMLCanvasElement>(null);
  const revisedCanvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (!result || !originalCanvas.current || !revisedCanvas.current || !overlay.current) return;
    const controller = new AbortController();
    void comparePdfPage(result, page, originalCanvas.current, revisedCanvas.current, controller.signal, overlay.current)
      .then((difference) => {
        if (!controller.signal.aborted) setPreview(difference);
      }).catch(() => {
        if (!controller.signal.aborted) setPreview("unavailable");
      });
    return () => controller.abort();
  }, [result, page]);

  function chooseFile(index: number, file: File | null): void {
    if (busy) return;
    active.current?.abort();
    active.current = null;
    setFiles((existing) => index === 0 ? [file, existing[1]] : [existing[0], file]);
    setResult(null);
    setPreview(null);
    setStatus("");
    setError("");
  }

  async function compare(): Promise<void> {
    const [originalFile, revisedFile] = files;
    if (busy || !originalFile || !revisedFile) return;
    active.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    active.current = controller;
    setResult(null);
    setPreview(null);
    setBusy(true);
    setError("");

    async function open(file: File, label: string) {
      setStatus(`Lecture du ${label}…`);
      try {
        return await openPdfPreview(file, signal, "compare");
      } catch (reason) {
        signal.throwIfAborted();
        const message = reason instanceof Error ? reason.message : "Impossible de lire ce PDF.";
        throw new Error(`${label} · ${message}`);
      }
    }

    try {
      const original = await open(originalFile, sides[0]);
      const revised = await open(revisedFile, sides[1]);
      const differences = await scanPdfDifferences({ original, revised }, signal, (number, total) => {
        setStatus(`Comparaison de la page ${number} sur ${total}…`);
      });
      signal.throwIfAborted();
      const changed = differences.filter((entry) => entry !== "same" && entry !== "unavailable").length;
      const unavailable = differences.filter((entry) => entry === "unavailable").length;
      const firstChange = differences.findIndex((entry) => entry !== "same" && entry !== "unavailable");
      setPage(firstChange >= 0 ? firstChange + 1 : 1);
      setHighlight(true);
      setResult({ original, revised, differences });
      const summary = changed ? `${changed} page${changed > 1 ? "s" : ""} avec des différences visibles.`
        : "Aucune différence visible sur les pages comparées.";
      setStatus(unavailable
        ? `${unavailable} page${unavailable > 1 ? "s" : ""} impossible${unavailable > 1 ? "s" : ""} à comparer.${unavailable < differences.length ? ` ${summary}` : ""}`
        : summary);
    } catch (reason) {
      if (signal.aborted) setStatus("Comparaison annulée.");
      else {
        setError(reason instanceof Error ? reason.message : "La comparaison a échoué.");
        setStatus("");
      }
      controller.abort();
      active.current = null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="workspace compare-workspace" aria-labelledby="compare-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="compare-workspace-title">Choisissez deux PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum par fichier.</p>
        <div className="compare-grid">
          {sides.map((label, index) => (
            <label key={label} className="compare-file sign-name">
              {label}
              <input type="file" accept=".pdf,application/pdf" disabled={busy}
                onChange={(event) => chooseFile(index, event.currentTarget.files?.[0] ?? null)} />
            </label>
          ))}
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={busy || !files[0] || !files[1]}
            onClick={() => void compare()}>Comparer les PDF</button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {result && (
          <section aria-labelledby="compare-result-title" className="compare-results">
            <h3 id="compare-result-title">Résultat de la comparaison</h3>
            <label className="sign-page">
              Page à afficher
              <select value={page} onChange={(event) => {
                setPreview(null);
                setPage(Number(event.currentTarget.value));
              }}>
                {result.differences.map((difference, index) => (
                  <option key={index + 1} value={index + 1}>Page {index + 1} · {differenceLabels[difference]}</option>
                ))}
              </select>
            </label>
            <p className="muted" role="status">{preview ? differenceLabels[preview] : "Chargement des aperçus…"}</p>
            {preview === "changed" && (
              <label className="compare-highlight">
                <input type="checkbox" checked={highlight} onChange={(event) => setHighlight(event.currentTarget.checked)} />
                Surligner les différences en rose
              </label>
            )}
            <div className="compare-grid compare-previews">
              <figure>
                <figcaption>{sides[0]}</figcaption>
                <canvas role="img" aria-label="Aperçu de la page originale" ref={originalCanvas}
                  hidden={!preview || preview === "unavailable" || page > result.original.pageCount} />
                {page > result.original.pageCount && <p>Cette page est absente.</p>}
              </figure>
              <figure>
                <figcaption>{sides[1]}</figcaption>
                <div className="compare-overlay-frame">
                  <canvas role="img" aria-label="Aperçu de la page révisée" ref={revisedCanvas}
                    hidden={!preview || preview === "unavailable" || page > result.revised.pageCount} />
                  <canvas ref={overlay} className="compare-overlay" aria-hidden="true" hidden={!highlight || preview !== "changed"} />
                </div>
                {page > result.revised.pageCount && <p>Cette page est absente.</p>}
              </figure>
            </div>
          </section>
        )}
      </div>
    </section>
  );
}
