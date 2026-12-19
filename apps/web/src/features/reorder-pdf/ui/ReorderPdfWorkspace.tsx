"use client";

import { reorderPdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

import { inspectPdfInWorker, reorderPagesInWorker } from "../../remove-pdf/infrastructure/WorkerPdfRemoveEngine";

function originalOrder(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function ReorderPdfWorkspace({
  inspect = inspectPdfInWorker,
  reorder = reorderPagesInWorker,
}: {
  readonly inspect?: typeof inspectPdfInWorker;
  readonly reorder?: typeof reorderPagesInWorker;
} = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [jumpPage, setJumpPage] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const jumpInput = useRef<HTMLInputElement>(null);
  const orderHeading = useRef<HTMLHeadingElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const changed = order.some((page, index) => page !== index + 1);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (downloadUrl) return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  useEffect(() => {
    if (jumpPage !== null) {
      jumpInput.current?.focus();
      jumpInput.current?.select();
    } else {
      restoreFocus.current?.focus();
      restoreFocus.current = null;
    }
  }, [jumpPage, order]);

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
    if (files.length > reorderPdfTool.limits.maxFiles) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const next = files[0];
    setFile(null);
    setOrder([]);
    setJumpPage(null);
    restoreFocus.current = null;
    void run("Lecture du PDF…", async (signal) => {
      const count = await inspect(next, signal, "reorder");
      signal.throwIfAborted();
      setFile(next);
      setOrder(originalOrder(count));
      setStatus(`${count} pages prêtes à réorganiser.`);
    });
  }

  function move(from: number, to: number): void {
    if (from === to) return;
    const next = [...order];
    const [page] = next.splice(from, 1);
    next.splice(to, 0, page);
    setOrder(next);
    setError("");
    setDownloadUrl(null);
    setStatus(`Page ${page} déplacée en position ${to + 1}.`);
  }

  function moveWithArrow(button: HTMLButtonElement, index: number, step: -1 | 1): void {
    const destination = index + step;
    const reachesBoundary = destination === (step === -1 ? 0 : order.length - 1);
    restoreFocus.current = reachesBoundary
      ? button.parentElement?.querySelector<HTMLButtonElement>("[data-jump]") ?? null
      : button;
    move(index, destination);
  }

  function exportPdf(): void {
    if (!file || !changed) return;
    setJumpPage(null);
    restoreFocus.current = null;
    void run("Préparation du PDF…", async (signal) => {
      const buffer = await reorder(file, order, signal);
      signal.throwIfAborted();
      setDownloadUrl(URL.createObjectURL(new Blob([buffer], { type: "application/pdf" })));
      setStatus("PDF prêt à télécharger.");
    });
  }

  return (
    <section className="workspace" aria-labelledby="reorder-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="reorder-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">De 2 à {reorderPdfTool.limits.maxPages} pages, 25 Mo maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {file
            ? <p className="loaded-document">{file.name} <small>{order.length} pages</small></p>
            : <p>Déposez un fichier ici</p>}
          <label className="file-button">
            {file ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                chooseFile(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {file && (
          <div className="reorder-selection">
            <div className="reorder-heading">
              <h3 id="reorder-list-title" ref={orderHeading} tabIndex={-1}>Ordre des pages</h3>
              <button type="button" className="text-button" disabled={!changed || busy} onClick={() => {
                setOrder(originalOrder(order.length));
                setJumpPage(null);
                restoreFocus.current = orderHeading.current;
                setError("");
                setDownloadUrl(null);
                setStatus("Ordre d’origine rétabli.");
              }}>Rétablir l’ordre d’origine</button>
            </div>
            <p className="muted" id="reorder-list-help">
              Les badges indiquent la nouvelle position. Utilisez les flèches ou « Déplacer ».
            </p>
            <ol className="reorder-list file-list" role="list" aria-labelledby="reorder-list-title" aria-describedby="reorder-list-help">
              {order.map((page, index) => (
                <li className="reorder-row" key={page} data-page={page}>
                  <div className="reorder-row-content">
                    <span className="reorder-position"><span className="sr-only">Position </span>{index + 1}</span>
                    <strong>Page {page}</strong>
                    <div className="reorder-actions">
                      <button type="button" aria-label={`Monter la page ${page}`} title="Monter"
                        disabled={busy || index === 0 || jumpPage !== null}
                        onClick={(event) => moveWithArrow(event.currentTarget, index, -1)}>↑</button>
                      <button type="button" aria-label={`Descendre la page ${page}`} title="Descendre"
                        disabled={busy || index === order.length - 1 || jumpPage !== null}
                        onClick={(event) => moveWithArrow(event.currentTarget, index, 1)}>↓</button>
                      <button type="button" aria-label={`Déplacer la page ${page}`} aria-expanded={jumpPage === page}
                        disabled={busy} data-jump onClick={(event) => {
                          restoreFocus.current = event.currentTarget;
                          setJumpPage(jumpPage === page ? null : page);
                        }}>Déplacer</button>
                    </div>
                  </div>
                  {jumpPage === page && (
                    <form className="reorder-jump" onKeyDown={(event) => {
                      if (event.key === "Escape") setJumpPage(null);
                    }} onSubmit={(event) => {
                      event.preventDefault();
                      const destination = jumpInput.current?.valueAsNumber;
                      if (destination === undefined || !Number.isInteger(destination) || destination < 1 || destination > order.length) return;
                      move(index, destination - 1);
                      setJumpPage(null);
                    }}>
                      <label htmlFor="reorder-destination">Nouvelle position <span className="sr-only">de la page {page}</span></label>
                      <input id="reorder-destination" ref={jumpInput} type="number" inputMode="numeric"
                        min={1} max={order.length} required defaultValue={index + 1} />
                      <button type="submit">Appliquer</button>
                      <button type="button" onClick={() => setJumpPage(null)}>Fermer</button>
                    </form>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={!changed || busy || jumpPage !== null}
            onClick={exportPdf}>Préparer le PDF</button>
          {busy && <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {downloadUrl && file && (
          <div className="split-results">
            <a className="download-button pdf-download-link" href={downloadUrl}
              download={`${file.name.replace(/\.pdf$/i, "").slice(0, 165) || "document"}-pages-reorganisees.pdf`}>
              Télécharger le PDF réorganisé
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
