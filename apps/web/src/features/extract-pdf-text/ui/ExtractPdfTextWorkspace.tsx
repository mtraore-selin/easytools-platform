"use client";

import { useEffect, useRef, useState } from "react";

import { ExtractedTextResult } from "../../text-shared/ExtractedTextResult";
import { extractPdfText } from "../infrastructure/extract-pdf-text";

export function ExtractPdfTextWorkspace() {
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  const workspace = useRef<HTMLElement>(null);
  const basename = name.replace(/\.pdf$/i, "").slice(0, 130) || "document";

  useEffect(() => {
    workspace.current?.setAttribute("data-ready", "true");
    return () => active.current?.abort();
  }, []);

  async function extract(file: File): Promise<void> {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setText("");
    setError("");
    setName(file.name);
    setBusy(true);
    setStatus("Lecture du PDF…");
    try {
      const result = await extractPdfText(file, controller.signal, (page, total) => {
        setStatus(`Analyse de la page ${page} sur ${total}…`);
      });
      controller.signal.throwIfAborted();
      setText(result.text);
      if (result.pagesWithText === 0) {
        setStatus("Aucun texte sélectionnable trouvé. Un document scanné peut nécessiter un OCR.");
      } else {
        setStatus(`Texte extrait · ${result.pagesWithText} sur ${result.totalPages} pages contiennent du texte.`);
      }
    } catch (reason) {
      setStatus(controller.signal.aborted ? "Extraction annulée." : "");
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "Impossible d’extraire le texte.");
      }
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  return (
    <section className="workspace" aria-labelledby="extract-text-title" ref={workspace} data-ready="false">
      <div className="workspace-card">
        <h2 id="extract-text-title">Choisissez votre PDF</h2>
        <p className="workspace-intro">25 Mo et 200 pages maximum.</p>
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
        {text && <ExtractedTextResult text={text} title="Texte extrait" filename={`${basename}.txt`} />}
      </div>
    </section>
  );
}
