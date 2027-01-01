"use client";

import { useState } from "react";
import { toDataURL } from "qrcode";

const maxBytes = 1024;
const imageSize = 1024;

export function QrCodeWorkspace() {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function generate() {
    setPreview("");
    setError("");
    if (new TextEncoder().encode(text).length > maxBytes) {
      setError("Le contenu dépasse 1 Ko. Raccourcissez le texte ou le lien.");
      return;
    }
    setBusy(true);
    try {
      setPreview(await toDataURL(text, { type: "image/png", width: imageSize, margin: 4, errorCorrectionLevel: "M" }));
    } catch {
      setError("Impossible de créer le QR code. Réessayez avec un texte ou un lien plus court.");
    } finally { setBusy(false); }
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="qr-title">
      <form className="workspace-card" onSubmit={(event) => {
        event.preventDefault();
        if (!busy && text.trim()) void generate();
      }}>
        <h2 id="qr-title">Saisissez le contenu du QR code</h2>
        <div className="source-editor latex-editor">
          <label className="source-label" htmlFor="qr-text">Lien ou texte</label>
          <textarea id="qr-text" rows={4} value={text} disabled={busy} spellCheck={false} onChange={(event) => {
            setText(event.target.value);
            setPreview("");
            setError("");
          }} />
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- A locally generated data URL needs no optimization.
          <img className="qr-preview" src={preview} width={imageSize} height={imageSize} alt="QR code généré" />
        )}
        <p className="status" role="status">{busy ? "Création du QR code…" : preview ? "QR code prêt à télécharger." : ""}</p>
        <div className="primary-actions merge-actions">
          <button type="submit" className="merge-button" disabled={busy || !text.trim()}>Générer le QR code</button>
          {preview && <a className="download-button" href={preview} download="qr-code.png">Télécharger le PNG</a>}
        </div>
      </form>
    </section>
  );
}
