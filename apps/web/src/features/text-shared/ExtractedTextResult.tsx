"use client";

import { useId, useRef, useState } from "react";

import { downloadBlob } from "../pdf-shared/download-blob";

export function ExtractedTextResult({ text, title, filename }: {
  readonly text: string;
  readonly title: string;
  readonly filename: string;
}) {
  const titleId = useId();
  const preview = useRef<HTMLTextAreaElement>(null);
  const [copyStatus, setCopyStatus] = useState("");

  async function copy(): Promise<void> {
    const field = preview.current;
    try {
      await navigator.clipboard.writeText(text);
      if (field && preview.current === field && field.value === text) setCopyStatus("Texte copié.");
    } catch {
      if (field && preview.current === field && field.value === text) {
        field.focus();
        field.select();
        setCopyStatus("Texte sélectionné. Utilisez la commande Copier de votre appareil.");
      }
    }
  }

  return (
    <section aria-labelledby={titleId} className="extracted-text">
      <h3 id={titleId}>{title}</h3>
      <div className="primary-actions">
        <button className="merge-button" type="button" onClick={() => void copy()}>Copier le texte</button>
        <button className="cancel-button" type="button" onClick={() => {
          downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), filename);
        }}>Télécharger le .txt</button>
      </div>
      <textarea aria-labelledby={titleId} rows={12} ref={preview} readOnly value={text} />
      <p className="status" role="status">{copyStatus}</p>
    </section>
  );
}
