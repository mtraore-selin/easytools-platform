"use client";

import { useEffect, useRef, useState } from "react";
import { SlideNavigation } from "../presentation-shared/SlideNavigation";
import { preparePowerPoint } from "./prepare-powerpoint";
import { fitPowerPointPreview, mountPowerPoint, powerpointFrameHtml, setPowerPointSlide } from "./printable-powerpoint";

interface Preview {
  readonly width: number;
  readonly height: number;
  readonly count: number;
  readonly incomplete: boolean;
}

export function PowerPointToPdfWorkspace() {
  const [filename, setFilename] = useState("");
  const [presentation, setPresentation] = useState<Preview | null>(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const workspace = useRef<HTMLElement>(null);
  const preview = useRef<HTMLIFrameElement>(null);
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    const frame = preview.current;
    if (!frame || !presentation) return;
    const fit = () => fitPowerPointPreview(frame, presentation.width, presentation.height);
    fit();
    const resize = new ResizeObserver(fit);
    resize.observe(frame);
    return () => resize.disconnect();
  }, [presentation]);

  async function load(files: FileList | null) {
    if (active.current || !files?.length) return;
    if (files.length > 1) {
      setError("Choisissez une seule présentation à la fois.");
      return;
    }
    const frame = preview.current?.contentDocument;
    if (!frame?.getElementById("powerpoint-content")) return;
    const source = files[0];
    const controller = new AbortController();
    active.current = controller;
    setFilename(source.name);
    setPresentation(null);
    setIndex(0);
    setError("");
    setBusy(true);
    setStatus("Lecture de la présentation…");
    frame.getElementById("powerpoint-content")?.replaceChildren();
    try {
      const result = await preparePowerPoint(source, controller.signal, (done, total) => {
        setStatus(`Préparation des diapositives · ${done} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      mountPowerPoint(frame, result, source.name);
      await Promise.all(Array.from(frame.images, (image) => image.decode().catch(() => undefined)));
      controller.signal.throwIfAborted();
      const count = result.slides.length;
      setPresentation({ width: result.width, height: result.height, count, incomplete: result.incomplete });
      setStatus(`${count} diapositive${count === 1 ? "" : "s"} à imprimer.`);
    } catch (reason) {
      if (workspace.current) {
        setStatus(controller.signal.aborted ? "Préparation annulée." : "");
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Impossible de préparer cette présentation.");
        }
      }
    } finally {
      active.current = null;
      if (workspace.current) setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="powerpoint-to-pdf-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="powerpoint-to-pdf-title">Choisissez votre présentation PowerPoint</h2>
        <p className="workspace-intro">Un fichier PPTX de 25 Mo et 200 diapositives maximum.</p>
        <div className={filename ? "reorder-file" : "drop-zone"} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
          event.preventDefault();
          void load(event.dataTransfer.files);
        }}>
          {filename ? <p className="loaded-document">{filename}</p> : <p>Déposez un PPTX ici</p>}
          <label className="file-button">
            {filename ? "Changer de présentation" : "Choisir un fichier PPTX"}
            <input className="sr-only" type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              disabled={busy} onChange={(event) => {
                void load(event.currentTarget.files);
                event.currentTarget.value = "";
              }} />
          </label>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{status}</p>
        {busy && <button className="cancel-button" type="button" onClick={() => active.current?.abort()}>Annuler</button>}
        {presentation && (
          <>
            <h3>Aperçu des diapositives</h3>
            <SlideNavigation index={index} count={presentation.count} onChange={(next) => {
              setIndex(next);
              const frame = preview.current?.contentDocument;
              if (frame) setPowerPointSlide(frame, next);
            }} />
          </>
        )}
        <iframe ref={preview} className="powerpoint-print-preview" title="Aperçu de la présentation PowerPoint"
          style={presentation ? { aspectRatio: presentation.width / presentation.height } : undefined} hidden={!presentation}
          sandbox="allow-same-origin allow-modals" srcDoc={powerpointFrameHtml}
          onLoad={() => workspace.current?.setAttribute("data-ready", "true")} />
        {presentation && (
          <>
            {presentation.incomplete && <p className="muted">Certains éléments ont été rendus partiellement. Vérifiez l’aperçu avant d’enregistrer le PDF.</p>}
            <div className="primary-actions merge-actions">
              <button className="merge-button" type="button" onClick={() => preview.current?.contentWindow?.print()}>
                Enregistrer en PDF
              </button>
            </div>
            <p className="muted">Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</p>
          </>
        )}
      </div>
    </section>
  );
}
