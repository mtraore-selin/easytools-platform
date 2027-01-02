"use client";

import { useRef, useState } from "react";
import { calculate, type Angle } from "./calculate";
import styles from "./calculator.module.css";

const keys = [
  "sin", "cos", "tan", "AC", "⌫",
  "asin", "acos", "atan", "(", ")",
  "ln", "log", "√", "x²", "xʸ",
  "π", "7", "8", "9", "÷",
  "e", "4", "5", "6", "×",
  "n!", "1", "2", "3", "−",
  "Ans", "0", ",", "=", "+",
];
const labels: Record<string, string> = {
  AC: "Tout effacer", "⌫": "Effacer un caractère", "√": "Racine carrée", "x²": "Carré",
  "xʸ": "Puissance", "n!": "Factorielle", Ans: "Dernier résultat",
};
const symbols: Record<string, string> = { "x²": "^2", "xʸ": "^", "n!": "!" };
const limit = 256;

export function CalculatorWorkspace() {
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Angle>("DEG");
  const [expression, setExpression] = useState("");
  const [answer, setAnswer] = useState(0);
  const [display, setDisplay] = useState("");
  const [error, setError] = useState("");

  function edit(value: string) {
    setExpression(value);
    setDisplay("");
    setError("");
  }

  function solve() {
    try {
      const result = calculate(expression, mode, answer);
      setAnswer(result);
      setDisplay(String(Number(result.toPrecision(14))).replace(".", ","));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Expression incorrecte.");
    }
  }

  function press(key: string) {
    const field = input.current;
    if (!field) return;
    if (key === "=") return solve();
    if (key === "AC") {
      setAnswer(0);
      return edit("");
    }
    const token = symbols[key] ?? (/^(sin|cos|tan|asin|acos|atan|ln|log|√)$/.test(key) ? key + "(" : key);
    let start = field.selectionStart ?? expression.length;
    const end = field.selectionEnd ?? expression.length;
    if (key === "⌫" && start === end) start = Math.max(0, start - 1);
    const insert = key === "⌫" ? "" : token;
    const restart = display && key !== "⌫";
    const prefix = restart ? ("+−×÷^!".includes(token[0]) ? "Ans" : "") : expression.slice(0, start);
    const next = prefix + insert + (restart ? "" : expression.slice(end));
    if (next.length > limit) return setError("Expression trop longue.");
    edit(next);
    const cursor = prefix.length + insert.length;
    requestAnimationFrame(() => field.setSelectionRange(cursor, cursor));
  }

  return (
    <section className={`workspace ${styles.calculator}`} aria-label="Calculatrice scientifique">
      <div className="workspace-card">
        <div className={styles.toolbar}>
          <span>Unité d’angle</span>
          {(["DEG", "RAD"] as const).map((unit) => (
            <button type="button" key={unit} aria-pressed={unit === mode}
              title={unit === "DEG" ? "Degrés" : "Radians"}
              onClick={() => { setMode(unit); edit(expression); }}>{unit}</button>
          ))}
        </div>
        <div className={styles.screen}>
          <input ref={input} aria-label="Expression" placeholder="0" autoComplete="off" spellCheck={false}
            value={expression} maxLength={limit} onChange={(event) => edit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "=") {
                event.preventDefault();
                solve();
              }
              if (event.key === "Escape") edit("");
            }} />
          {error ? <span role="alert">{error}</span> : <output aria-label="Résultat">{display}</output>}
        </div>
        <div className={styles.keys}>
          {keys.map((key) => (
            <button type="button" key={key} aria-label={labels[key]} onClick={() => press(key)}
              data-kind={key === "=" ? "equals" : "÷×−+".includes(key) ? "operator" : /^[0-9,]$/.test(key) ? "digit" : "function"}>
              {key}
            </button>
          ))}
        </div>
        <p className="muted">DEG pour les degrés, RAD pour les radians. Utilisez log pour la base 10 et ln pour le logarithme naturel.</p>
      </div>
    </section>
  );
}
