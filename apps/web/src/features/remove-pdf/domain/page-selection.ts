export const MAX_PAGE_SELECTION_LENGTH = 2000;
export type PageSelectionMode = "remove" | "extract";

interface PageSelection {
  readonly pages: readonly number[];
  readonly error?: string;
}

export function parsePageSelection(
  value: string,
  pageCount: number,
  mode: PageSelectionMode = "remove",
): PageSelection {
  if (value.length > MAX_PAGE_SELECTION_LENGTH) {
    return { pages: [], error: "La sélection est trop longue." };
  }
  if (!value.trim()) {
    const action = mode === "extract" ? "extraire" : "supprimer";
    return { pages: [], error: `Saisissez les pages à ${action}.` };
  }

  const pages = new Set<number>();
  for (const token of value.split(",")) {
    const range = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(token.trim());
    if (!range) return { pages: [], error: "Utilisez des numéros ou des plages séparés par des virgules." };
    const first = Number(range[1]);
    const last = Number(range[2] ?? range[1]);
    if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last > pageCount) {
      return { pages: [], error: `Choisissez des pages entre 1 et ${pageCount}.` };
    }
    if (first > last) return { pages: [], error: "Le début d’une plage doit précéder sa fin." };
    for (let page = first; page <= last; page++) pages.add(page);
  }
  if (mode === "remove" && pages.size === pageCount) {
    return { pages: [], error: "Conservez au moins une page." };
  }
  return { pages: [...pages].sort((a, b) => a - b) };
}
