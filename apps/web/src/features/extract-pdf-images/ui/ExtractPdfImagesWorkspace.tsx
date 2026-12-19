"use client";

import { useEffect, useRef, useState } from "react";

import { extractPdfImages, type ExtractedPdfImage } from "../infrastructure/extract-pdf-images";

interface ImageDownload extends ExtractedPdfImage {
  readonly url: string;
  readonly name: string;
}

export function ExtractPdfImagesWorkspace() {
  const [images, setImages] = useState<readonly ImageDownload[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  useEffect(() => () => {
    for (const image of images) URL.revokeObjectURL(image.url);
  }, [images]);

  async function extract(file: File) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setImages([]);
    setError("");
    setName(file.name);
    setStatus("Lecture du PDF…");
    try {
      const result = await extractPdfImages(file, controller.signal, (page, total) => {
        setStatus(`Analyse de la page ${page} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      const basename = file.name.replace(/\.pdf$/i, "").slice(0, 130) || "document";
      setImages(result.images.map((image, index) => ({
        ...image, url: URL.createObjectURL(image.blob),
        name: `${basename}-page-${image.page}-image-${index + 1}.png`,
      })));
      const count = result.images.length;
      const summary = count === 0 ? "Aucune image compatible trouvée."
        : count === 1 ? "1 image prête à télécharger." : `${count} images prêtes à télécharger.`;
      const detail = result.limited ? " Limite d’extraction atteinte."
        : result.omitted ? " Certaines images n’ont pas pu être exportées." : "";
      setStatus(summary + detail);
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Extraction annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible d’extraire les images.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="extract-images-workspace-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="extract-images-workspace-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo, 200 pages et jusqu’à 100 images par extraction.</p>
        <div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          if (busy) return;
          if (event.dataTransfer.files.length > 1) {
            setError("Choisissez un seul PDF à la fois.");
            return;
          }
          const file = event.dataTransfer.files[0];
          if (file) void extract(file);
        }}>
          <p>Déposez un fichier ici</p>
          <label className="file-button">
            {name ? "Changer de PDF" : "Choisir un fichier PDF"}
            <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void extract(file);
              }} />
          </label>
        </div>
        {name && <p className="loaded-document">{name}</p>}
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        {images.length > 0 && (
          <ul className="pdf-image-results" aria-label="Images extraites">
            {images.map((image, index) => (
              <li key={image.name}>
                {/* eslint-disable-next-line @next/next/no-img-element -- The image is a local object URL. */}
                <img src={image.url} alt="" width={image.width} height={image.height} loading="lazy" />
                <p><strong>Image {index + 1}</strong> · Page {image.page}</p>
                <p className="muted">{image.width} × {image.height} px</p>
                <a className="download-button" href={image.url} download={image.name}>Télécharger l’image {index + 1}</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
