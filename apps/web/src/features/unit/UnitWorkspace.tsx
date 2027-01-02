"use client";

import { useState } from "react";
import { Choices } from "../converter-shared/Choices";
import styles from "../converter-shared/converter.module.css";
import { convert, groups, parseValue } from "./units";

const format = new Intl.NumberFormat("fr-FR", { maximumSignificantDigits: 12 });

export function UnitWorkspace() {
  const [group, setGroup] = useState("Longueur");
  const [text, setText] = useState("1000");
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(1);
  const units = groups[group];
  const options = units.map(({ label, symbol }, index) => <option key={label} value={index}>{label} ({symbol})</option>);
  const value = parseValue(text);
  const result = value === null ? null : convert(value, units[from], units[to]);
  const invalid = result === null || !Number.isFinite(result);

  return (
    <section className={`workspace ${styles.converter}`} aria-label="Convertisseur d’unités">
      <div className={`workspace-card ${styles.stack}`}>
        <Choices label="Grandeur" options={Object.keys(groups)} value={group} onChange={(next) => {
          setGroup(next);
          setFrom(0);
          setTo(1);
        }} />
        <label className="sign-name">Valeur à convertir
          <input inputMode="decimal" value={text} aria-invalid={invalid} onChange={(e) => setText(e.target.value)} />
        </label>
        {invalid && <p role="alert">Saisissez un nombre valide, par exemple 12,5.</p>}
        <div className={styles.pair}>
          <label>De<select value={from} onChange={(e) => setFrom(Number(e.target.value))}>{options}</select></label>
          <button type="button" aria-label="Inverser les unités" onClick={() => {
            setFrom(to);
            setTo(from);
          }}>⇄</button>
          <label>Vers<select value={to} onChange={(e) => setTo(Number(e.target.value))}>{options}</select></label>
        </div>
        <div className={styles.result}>
          <span>{units[from].label} → {units[to].label}</span>
          <output>{invalid ? "—" : format.format(result)} {units[to].symbol}</output>
        </div>
      </div>
    </section>
  );
}
