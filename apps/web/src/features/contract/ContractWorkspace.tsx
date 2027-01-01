"use client";

import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./contract.module.css";

const templates = [
  { label: "Prestation", title: "Contrat de prestation de services", first: "Prestataire", second: "Client",
    subject: "Décrivez la mission et les livrables.", timing: "Durée et échéances", terms: "Prix et modalités de paiement" },
  { label: "Vente", title: "Contrat de vente", first: "Vendeur", second: "Acheteur",
    subject: "Décrivez les biens, leur état et les quantités.", timing: "Livraison et réception", terms: "Prix et modalités de paiement" },
  { label: "Confidentialité", title: "Accord de confidentialité", first: "Partie divulgatrice", second: "Partie destinataire",
    subject: "Précisez les informations concernées et la finalité du partage.", timing: "Durée de confidentialité", terms: "Utilisations autorisées et exclusions" },
];

const initial = { first: "", second: "", subject: "", timing: "", terms: "", extra: "", place: "", date: "" };
const frame = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Contrat</title>
<style>
@page { size: A4; margin: 20mm; }
body { margin: 0; color: #17233c; font: 11pt/1.5 Georgia, serif; overflow-wrap: anywhere; }
h1 { font-size: 1.65em; line-height: 1.2; border-bottom: 2px solid; padding-bottom: .65em; margin: 0; }
h2 { font: bold 1em/1.4 Arial,sans-serif; margin: 1.3em 0 .25em; break-after: avoid; }
p { margin: 0; white-space: pre-wrap; }
footer { margin-top: 2em; break-inside: avoid; }
div { display: grid; grid-template-columns: 1fr 1fr; gap: 1em; margin-top: 1em; padding-bottom: 5em; }
span { border-top: 1px solid #aeb8cc; padding-top: .5em; }
@media screen { body { padding: 7%; font-size: clamp(13px, 3vw, 16px); } }
</style></head><body></body></html>`;

export function ContractWorkspace() {
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState(() => templates.map(() => initial));
  const [body, setBody] = useState<HTMLElement | null>(null);
  const attachPreview = useCallback((element: HTMLIFrameElement | null) => {
    setBody(element?.contentDocument?.body ?? null);
  }, []);
  const model = templates[index];
  const draft = drafts[index];
  const fields = [
    ["first", model.first, "Nom ou raison sociale, adresse"],
    ["second", model.second, "Nom ou raison sociale, adresse"],
    ["subject", "Objet du contrat", model.subject],
    ["timing", model.timing, "Précisez les dates et conditions."],
    ["terms", model.terms, "Décrivez les modalités convenues."],
    ["extra", "Clauses complémentaires", "Ajoutez vos autres conditions."],
  ] as const;
  const ready = fields.every(([key]) => key === "extra" || draft[key].trim()) && draft.place.trim() && draft.date;

  function update(key: keyof typeof initial, value: string) {
    setDrafts(drafts.map((item, i) => i === index ? { ...item, [key]: value } : item));
  }

  return (
    <section className="workspace source-workspace" aria-labelledby="contract-title">
      <div className="workspace-card">
        <h2 id="contract-title">Personnalisez votre contrat</h2>
        <p className="muted">Ces trames sont à compléter et à faire relire avant signature. Vos données restent dans cet onglet.</p>
        <div className={styles.layout}>
          <div className={styles.editor}>
            <fieldset>
              <legend>Modèle de contrat</legend>
              {templates.map(({ label }, i) => (
                <label key={label}>
                  <input type="radio" name="template" checked={index === i} onChange={() => setIndex(i)} />
                  {label}
                </label>
              ))}
            </fieldset>
            {fields.map(([key, label, hint]) => (
              <label className="sign-name" key={key}>{label}{key === "extra" && " (facultatif)"}
                <textarea required={key !== "extra"} rows={key === "subject" ? 3 : 2} placeholder={hint}
                  value={draft[key]} onChange={(event) => update(key, event.target.value)} />
              </label>
            ))}
            <div className={styles.signature}>
              <label className="sign-name">Lieu de signature<input required value={draft.place} onChange={(event) => update("place", event.target.value)} /></label>
              <label className="sign-name">Date de signature<input required type="date" value={draft.date} onChange={(event) => update("date", event.target.value)} /></label>
            </div>
          </div>
          <div className={styles.preview}>
            <h3>Aperçu du contrat</h3>
            <iframe ref={attachPreview} title="Aperçu du contrat" sandbox="allow-same-origin allow-modals" srcDoc={frame}
              onLoad={(event) => attachPreview(event.currentTarget)} />
            {body && createPortal(<>
              <h1>{model.title}</h1>
              {fields.map(([key, label]) => key === "extra" && !draft.extra.trim() ? null : (
                <section key={key}><h2>{label}</h2><p>{draft[key].trim() || "À compléter"}</p></section>
              ))}
              <footer>
                <p>Fait à {draft.place.trim() || "…"}, le {draft.date ? draft.date.split("-").reverse().join("/") : "…"}</p>
                <div><span>Signature · {model.first}</span><span>Signature · {model.second}</span></div>
              </footer>
            </>, body)}
            <button type="button" className="merge-button" disabled={!ready || !body}
              onClick={() => body?.ownerDocument.defaultView?.print()}>Enregistrer en PDF</button>
            <p className="muted">{ready ? "Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF »." : "Complétez les champs obligatoires pour activer l’export."}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
