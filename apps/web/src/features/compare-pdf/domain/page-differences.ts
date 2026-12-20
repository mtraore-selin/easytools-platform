export function markPixelDifferences(
  original: Uint8ClampedArray,
  revised: Uint8ClampedArray,
  overlay?: Uint8ClampedArray,
): boolean {
  let changed = false;
  for (let offset = 0; offset < original.length; offset += 4) {
    if (original[offset] === revised[offset] && original[offset + 1] === revised[offset + 1]
      && original[offset + 2] === revised[offset + 2] && original[offset + 3] === revised[offset + 3]) continue;
    if (!overlay) return true;
    changed = true;
    overlay[offset] = 212;
    overlay[offset + 1] = 29;
    overlay[offset + 2] = 111;
    overlay[offset + 3] = 180;
  }
  return changed;
}

export type PageDifference = "same" | "changed" | "size" | "removed" | "added" | "unavailable";

export const differenceLabels: Record<PageDifference, string> = {
  same: "Aucune différence visible",
  changed: "Page modifiée",
  size: "Dimensions différentes",
  removed: "Absente de la version révisée",
  added: "Absente de l’original",
  unavailable: "Comparaison impossible",
};
