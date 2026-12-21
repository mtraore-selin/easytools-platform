"use client";

import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { getSelectionError, imageAccept } from "../domain/images-to-pdf";
import { imagesToPdfInWorker } from "../infrastructure/images-to-pdf-in-worker";

interface SelectedImage {
  readonly id: number;
  readonly file: File;
}

export function ImagesToPdfWorkspace() {
  const [images, setImages] = useState<SelectedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const sequence = useRef(0);
  const workspace = useRef<HTMLElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  function addImages(files: FileList | null) {
    if (active.current || !files?.length) return;
    const incoming = Array.from(files);
    const invalid = getSelectionError([...images.map(({ file }) => file), ...incoming]);
    setError(invalid ?? "");
    setStatus("");
    if (invalid) return;
    const additions = incoming.map((file) => ({ id: sequence.current++, file }));
    setImages((current) => [...current, ...additions]);
    const count = images.length + additions.length;
    setStatus(count === 1 ? "Une image sélectionnée." : `${count} images sélectionnées.`);
  }

  function moveImage(index: number, direction: -1 | 1) {
    const next = index + direction;
    if (active.current || !images[next]) return;
    setImages((current) => {
      const sorted = [...current];
      [sorted[index], sorted[next]] = [sorted[next], sorted[index]];
      return sorted;
    });
    setStatus(`« ${images[index].file.name} » déplacée en position ${next + 1}.`);
  }

  function removeImage(entry: SelectedImage) {
    if (active.current) return;
    setImages((current) => current.filter(({ id }) => id !== entry.id));
    setError("");
    setStatus(`« ${entry.file.name} » retirée.`);
  }

  async function createPdf() {
    if (active.current || !images.length) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    setStatus("Préparation du PDF…");
    try {
      const buffer = await imagesToPdfInWorker(images.map(({ file }) => file), controller.signal, (completed) => {
        setStatus(completed < images.length ? `Images traitées : ${completed} sur ${images.length}.` : "Enregistrement du PDF…");
      });
      controller.signal.throwIfAborted();
      downloadBlob(new Blob([buffer], { type: "application/pdf" }), "images.pdf");
      setStatus(images.length === 1 ? "PDF d’une page téléchargé." : `PDF de ${images.length} pages téléchargé.`);
    } catch (reason) {
      if (controller.signal.aborted) {
        setStatus("Création annulée.");
      } else {
        setStatus("");
        setError(reason instanceof Error ? reason.message : "Impossible de créer le PDF.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="images-to-pdf-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="images-to-pdf-title">Choisissez vos images</h2>
        <p className="workspace-intro">JPG, PNG ou WebP fixe · 20 images · 25 Mo par fichier · 50 Mo au total</p>
        <div className="drop-zone"
          onDragOver={(event) => {
            event.preventDefault();
            if (event.dataTransfer.types.includes("Files")) event.dataTransfer.dropEffect = busy ? "none" : "copy";
          }}
          onDrop={(event) => {
            event.preventDefault();
            addImages(event.dataTransfer.files);
          }}>
          <p>Déposez vos images ici</p>
          <label className="file-button">
            {images.length ? "Ajouter des images" : "Choisir des images"}
            <input className="sr-only" type="file" accept={imageAccept} multiple disabled={busy}
              onChange={(event) => {
                addImages(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {images.length > 0 && (
          <div className="selection">
            <div className="selection-heading"><h3 id="image-page-order">Ordre des pages</h3></div>
            <ol className="file-list" aria-labelledby="image-page-order">
              {images.map((entry, index) => (
                <li className="file-item" key={entry.id}>
                  <span className="file-index" aria-hidden="true">{index + 1}</span>
                  <span className="file-details"><strong>{entry.file.name}</strong></span>
                  <span className="file-actions">
                    <button type="button" onClick={() => moveImage(index, -1)} disabled={busy || index === 0}
                      aria-label={`Monter ${entry.file.name}`}>↑</button>
                    <button type="button" onClick={() => moveImage(index, 1)} disabled={busy || index === images.length - 1}
                      aria-label={`Descendre ${entry.file.name}`}>↓</button>
                    <button type="button" className="remove-button" onClick={() => removeImage(entry)} disabled={busy}
                      aria-label={`Retirer ${entry.file.name}`}>×</button>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        <div className="primary-actions merge-actions">
          <button className="merge-button" type="button" disabled={busy || !images.length} onClick={() => void createPdf()}>
            {busy ? "Création du PDF…" : "Créer et télécharger le PDF"}
          </button>
          {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        </div>
      </div>
    </section>
  );
}
