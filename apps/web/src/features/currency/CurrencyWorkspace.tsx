"use client";

import { useEffect, useState } from "react";
import { parseAmount, type Rates } from "./rates";
import styles from "../converter-shared/converter.module.css";

const names = new Intl.DisplayNames("fr", { type: "currency" });
const precision = new Intl.NumberFormat("fr-FR", { maximumSignificantDigits: 7 });

export function CurrencyWorkspace() {
  const [data, setData] = useState<Rates | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [amount, setAmount] = useState("100");
  const [from, setFrom] = useState("EUR");
  const [to, setTo] = useState("USD");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/exchange-rates", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((result: Rates) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [attempt]);

  const number = parseAmount(amount);
  const rate = data && data.rates[to] / data.rates[from];
  const result = rate && number !== null ? number * rate : null;
  const options = Object.keys(data?.rates ?? {}).sort().map((code) => (
    <option key={code} value={code}>{code} — {names.of(code)}</option>
  ));

  return (
    <section className={`workspace ${styles.converter}`} aria-label="Convertisseur de devises">
      <div className="workspace-card">
        <label className="sign-name">Montant
          <input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)}
            aria-invalid={number === null} aria-describedby={number === null ? "amount-error" : undefined} />
        </label>
        {number === null && <p id="amount-error" role="alert">Saisissez un montant positif ou nul avec 12 chiffres maximum avant la virgule et 6 après.</p>}
        {error ? (
          <div className="error-panel" role="alert">
            <p>Les taux de la BCE sont indisponibles pour le moment.</p>
            <button type="button" className="cancel-button" onClick={() => {
              setError(false);
              setAttempt(attempt + 1);
            }}>Réessayer</button>
          </div>
        ) : data && rate ? (
          <>
            <div className={styles.pair}>
              <label>De<select value={from} onChange={(event) => setFrom(event.target.value)}>{options}</select></label>
              <button type="button" aria-label="Inverser les devises" onClick={() => {
                setFrom(to);
                setTo(from);
              }}>⇄</button>
              <label>Vers<select value={to} onChange={(event) => setTo(event.target.value)}>{options}</select></label>
            </div>
            <div className={styles.result}>
              <span>Montant converti</span>
              <output>{result === null ? "—" : result.toLocaleString("fr-FR", {
                style: "currency", currency: to, currencyDisplay: "code",
                ...(result > 0 && result < 1 ? { maximumSignificantDigits: 6 } : {}),
              })}</output>
              <span>1 {from} = {precision.format(rate)} {to}</span>
            </div>
            <p className="muted">
              <a href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.fr.html">Taux BCE</a>
              {" du "}<time dateTime={data.date}>{data.date.split("-").reverse().join("/")}</time> · Conversion indicative, hors frais bancaires.
            </p>
          </>
        ) : <p role="status">Chargement des taux de change…</p>}
      </div>
    </section>
  );
}
