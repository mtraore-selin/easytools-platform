"use client";

import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../pdf-shared/download-blob";
import { cardFields, cardHeightPx, cardThemes, cardWidthPx, drawBusinessCard, makeBusinessCardPdf, type CardDetails, type CardTheme } from "./business-card";

const emptyCard: CardDetails = { name: "", role: "", company: "", email: "", phone: "", website: "" };

export function BusinessCardWorkspace() {
  const [details, setDetails] = useState(emptyCard);
  const [theme, setTheme] = useState<CardTheme>("navy");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const example = !Object.values(details).some((value) => value.trim());

  useEffect(() => {
    if (canvas.current) setReady(drawBusinessCard(canvas.current, details, theme, example));
  }, [details, theme, example]);

  async function save(format: "pdf" | "png") {
    const preview = canvas.current;
    if (!preview || !ready || !details.name.trim() || busy) return;
    setError("");
    setStatus("");
    setBusy(true);
    try {
      const png = await new Promise<Blob | null>((resolve) => preview.toBlob(resolve, "image/png"));
      if (!png) throw new Error("Impossible de préparer l’image.");
      const blob = format === "pdf" ? await makeBusinessCardPdf(png) : png;
      downloadBlob(blob, `carte-de-visite.${format}`);
      setStatus("Votre carte est prête.");
    } catch {
      setError("Impossible de télécharger la carte. Réessayez dans un navigateur récent.");
    } finally { setBusy(false); }
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="business-card-title">
      <div className="workspace-card">
        <h2 id="business-card-title">Personnalisez votre carte</h2>
        <div className="business-card-layout">
          <div className="business-card-fields">
            {cardFields.map(({ key, label, limit, example: placeholder }) => (
              <label className="sign-name" key={key}>{label}
                <input value={details[key]} maxLength={limit} placeholder={placeholder} disabled={busy}
                  type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                  onChange={(event) => {
                    setDetails({ ...details, [key]: event.target.value });
                    setStatus("");
                    setError("");
                  }} />
              </label>
            ))}
          </div>
          <div className="business-card-preview">
            <h3>{example ? "Exemple de carte" : "Aperçu de la carte"}</h3>
            <canvas ref={canvas} width={cardWidthPx} height={cardHeightPx} role="img"
              aria-label={example ? "Exemple de carte de visite" : "Aperçu de votre carte de visite"} />
            <p className="muted">85 × 55 mm · Recto</p>
            <fieldset className="business-card-themes" disabled={busy}>
              <legend>Couleurs</legend>
              <div>
                {Object.entries(cardThemes).map(([id, { label, paper, ink, accent, muted }]) => (
                  <label key={id}>
                    <input type="radio" name="card-theme" value={id} checked={theme === id}
                      onChange={() => {
                        setTheme(id as CardTheme);
                        setStatus("");
                        setError("");
                      }} />
                    <svg aria-hidden="true" viewBox="0 0 85 55">
                      <rect width="85" height="55" fill={paper} />
                      <path d="M0 0h3v55H0zM9 8h21v3H9zM9 29h11v1H9z" fill={accent} />
                      <path d="M9 15h49v5H9z" fill={ink} />
                      <path d="M9 23h29M9 36h36M9 41h24M9 46h32" stroke={muted} strokeWidth="2" />
                    </svg>
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>
        {error && <p className="error-panel" role="alert">{error}</p>}
        <p className="status" role="status">{busy ? "Préparation du fichier…" : status}</p>
        <div className="primary-actions merge-actions">
          <button type="button" className="merge-button" disabled={!ready || !details.name.trim() || busy}
            onClick={() => void save("pdf")}>Télécharger le PDF</button>
          <button type="button" className="cancel-button" disabled={!ready || !details.name.trim() || busy}
            onClick={() => void save("png")}>Télécharger le PNG</button>
        </div>
      </div>
    </section>
  );
}
