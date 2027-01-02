import { useId } from "react";
import styles from "./converter.module.css";

export function Choices({ label, options, value, onChange }: {
  label: string;
  options: readonly string[];
  value: string;
  onChange: (choice: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className={styles.choices}>
      <legend>{label}</legend>
      {options.map((choice) => (
        <label key={choice}>
          <input type="radio" name={name} checked={value === choice} onChange={() => onChange(choice)} />
          {choice}
        </label>
      ))}
    </fieldset>
  );
}
