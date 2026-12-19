"use client";

import { rotatePdfTool } from "@easytools/tool-manifest";
import { useEffect, useRef, useState } from "react";

import { inspectPdfInWorker, rotatePagesInWorker } from "../../remove-pdf/infrastructure/WorkerPdfRemoveEngine";

const turns = [
  { delta: -90, direction: "gauche", icon: "↶" },
  { delta: 90, direction: "droite", icon: "↷" },
] as const;

const rotationLabels: Record<number, string> = {
  0: "Rotation inchangée",
  90: "90° à droite",
  180: "180°",
  270: "90° à gauche",
};

function noRotations(count: number): number[] {
  return Array.from({ length: count }, () => 0);
}

export function RotatePdfWorkspace({
  inspect = inspectPdfInWorker,
  rotate = rotatePagesInWorker,
}: {
  readonly inspect?: typeof inspectPdfInWorker;
  readonly rotate?: typeof rotatePagesInWorker;
} = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [rotations, setRotations] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const listTitle = useRef<HTMLHeadingElement>(null);
  const changed = rotations.some((angle) => angle !== 0);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => {
    if (downloadUrl) return () => URL.revokeObjectURL(downloadUrl);
  }, [downloadUrl]);

  useEffect(() => {
    if (file) listTitle.current?.focus();
  }, [file]);

  async function run(message: string, operation: (signal: AbortSignal) => Promise<void>): Promise<void> {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setDownloadUrl(null);
    setStatus(message);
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
    if (files.length > rotatePdfTool.limits.maxFiles) {
      setError("Choisissez un seul PDF à la fois.");
      return;
    }
    const next = files[0];
    setFile(null);
    setRotations([]);
    void run("Lecture du PDF…", async (signal) => {
      const count = await inspect(next, signal, "rotate");
      signal.throwIfAborted();
      setFile(next);
      setRotations(noRotations(count));
      setStatus("PDF prêt. Choisissez les pages à faire pivoter.");
    });
  }

  function turn({ delta, direction }: (typeof turns)[number], pageIndex?: number): void {
    const next = rotations.map((angle, index) =>
      pageIndex === undefined || index === pageIndex ? (angle + delta + 360) % 360 : angle,
    );
    setRotations(next);
    setDownloadUrl(null);
    setError("");
    setStatus(pageIndex === undefined
      ? `Rotation de 90° à ${direction} appliquée à tout le document.`
      : `Page ${pageIndex + 1} · ${rotationLabels[next[pageIndex]]}.`);
  }

  function preparePdf(): void {
    if (!file || !changed) return;
    void run("Préparation du PDF…", async (signal) => {
      const bytes = await rotate(file, rotations, signal);
      signal.throwIfAborted();
      setDownloadUrl(URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })));
      setStatus("PDF prêt à télécharger.");
    });
  }

  return (
    <section className="workspace" aria-labelledby="rotate-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="rotate-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">{rotatePdfTool.limits.maxPages} pages et 25 Mo maximum.</p>
        <div className={file ? "reorder-file" : "drop-zone"}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            chooseFile(event.dataTransfer.files);
          }}>
          {file
            ? <p className="loaded-document">{file.name} <small>{rotations.length} page{rotations.length > 1 ? "s" : ""}</small></p>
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
              <h3 id="rotate-list-title" ref={listTitle} tabIndex={-1}>Rotation des pages</h3>
              <button type="button" className="text-button" disabled={!changed || busy} onClick={() => {
                setRotations(noRotations(rotations.length));
                setDownloadUrl(null);
                setError("");
                setStatus("Rotations d’origine rétablies.");
                listTitle.current?.focus();
              }}>Rétablir les rotations d’origine</button>
            </div>
            <p className="muted" id="rotate-list-help">Les angles indiquent la rotation ajoutée à chaque page.</p>
            <div className="rotate-toolbar reorder-actions" role="group" aria-label="Tourner tout le document">
              {turns.map((option) => (
                <button key={option.direction} type="button" disabled={busy}
                  aria-label={`Tourner toutes les pages à ${option.direction}`} onClick={() => turn(option)}>
                  <span aria-hidden="true">{option.icon}</span> Tout à {option.direction}
                </button>
              ))}
            </div>
            <ol className="reorder-list file-list" role="list" aria-labelledby="rotate-list-title" aria-describedby="rotate-list-help">
              {rotations.map((angle, index) => (
                <li className="reorder-row reorder-row-content" key={index}>
                  <span className="rotate-preview" aria-hidden="true">
                    <span style={{ transform: `rotate(${angle}deg)` }}>↑</span>
                  </span>
                  <span className="rotate-page-label"><strong>Page {index + 1}</strong><small>{rotationLabels[angle]}</small></span>
                  <div className="reorder-actions">
                    {turns.map((option) => (
                      <button key={option.direction} type="button" disabled={busy}
                        aria-label={`Tourner la page ${index + 1} à ${option.direction}`}
                        title={`Tourner à ${option.direction}`} onClick={() => turn(option, index)}>
                        {option.icon}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions">
          <button type="button" className="merge-button" disabled={!changed || busy} onClick={preparePdf}>Préparer le PDF</button>
          {busy && <button type="button" className="cancel-button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
        {downloadUrl && file && (
          <div className="split-results">
            <a className="download-button pdf-download-link" href={downloadUrl}
              download={`${file.name.replace(/\.pdf$/i, "").slice(0, 170) || "document"}-pages-pivotees.pdf`}>
              Télécharger le PDF pivoté
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
