export function SlideNavigation({ index, count, onChange }: {
  readonly index: number;
  readonly count: number;
  readonly onChange: (index: number) => void;
}) {
  return (
    <div className="slide-navigation">
      <button type="button" aria-label="Diapositive précédente" disabled={index === 0}
        onClick={() => onChange(index - 1)}>‹</button>
      <select aria-label="Diapositive affichée" value={index} onChange={(event) => onChange(Number(event.currentTarget.value))}>
        {Array.from({ length: count }, (_, position) => (
          <option key={position} value={position}>Diapositive {position + 1} sur {count}</option>
        ))}
      </select>
      <button type="button" aria-label="Diapositive suivante" disabled={index === count - 1}
        onClick={() => onChange(index + 1)}>›</button>
    </div>
  );
}
