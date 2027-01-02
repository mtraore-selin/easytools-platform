"use client";

import { useState } from "react";
import { Choices } from "../converter-shared/Choices";
import styles from "../converter-shared/converter.module.css";
import { calculateVat, hundredths } from "./vat";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const presets = ["20 %", "10 %", "5,5 %", "2,1 %", "Autre"];

export function VatWorkspace() {
  const [mode, setMode] = useState("HT");
  const [amount, setAmount] = useState("100");
  const [choice, setChoice] = useState(presets[0]);
  const [custom, setCustom] = useState("");
  const cents = hundredths(amount);
  const rate = hundredths(choice === "Autre" ? custom : choice.split(" ")[0]);
  const invalidRate = rate === null || rate > 10000n;
  const result = cents === null || invalidRate ? null : calculateVat(cents, rate, mode === "TTC");

  return (
    <section className={`workspace ${styles.converter}`} aria-label="Calculateur de TVA">
      <div className={`workspace-card ${styles.stack}`}>
        <Choices label="Montant de départ" options={["HT", "TTC"]} value={mode} onChange={setMode} />
        <label className="sign-name">Montant {mode} (€)
          <input inputMode="decimal" value={amount} aria-invalid={cents === null} onChange={(e) => setAmount(e.target.value)} />
        </label>
        {cents === null && <p role="alert">Saisissez un montant positif ou nul avec au maximum 12 chiffres avant la virgule et 2 après.</p>}
        <Choices label="Taux de TVA" options={presets} value={choice} onChange={setChoice} />
        {choice === "Autre" && (
          <label className="sign-name">Taux personnalisé (%)
            <input inputMode="decimal" placeholder="Ex. 8,5" value={custom} aria-invalid={invalidRate} onChange={(e) => setCustom(e.target.value)} />
          </label>
        )}
        {invalidRate && <p role="alert">Indiquez un taux de 0 à 100 % avec deux décimales maximum.</p>}
        <div className={styles.result} aria-live="polite" aria-atomic="true">
          {result && <dl className={styles.summary}>
            <div><dt>Montant HT</dt><dd>{euro.format(Number(result.net) / 100)}</dd></div>
            <div><dt>TVA</dt><dd>{euro.format(Number(result.tax) / 100)}</dd></div>
            <div><dt>Total TTC</dt><dd>{euro.format(Number(result.gross) / 100)}</dd></div>
          </dl>}
        </div>
        <p className="muted">Calcul arrondi au centime. Vérifiez le <a href="https://www.economie.gouv.fr/entreprises/gerer-sa-fiscalite-et-ses-impots/autres-impots-et-taxes/entreprises-ce-que-vous-devez-savoir-sur-la-tva">taux applicable à votre opération</a>.</p>
      </div>
    </section>
  );
}
