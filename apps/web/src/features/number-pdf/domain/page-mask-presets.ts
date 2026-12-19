import type { PageMaskBounds } from "./page-mask";

export const pageMaskPresets = [
  { id: "bottom-left", label: "Numéro en bas à gauche", bounds: { left: 0, top: 920, right: 180, bottom: 1000 } },
  { id: "header", label: "Bande d’en-tête", bounds: { left: 0, top: 0, right: 1000, bottom: 65 } },
  { id: "footer", label: "Bande de pied de page", bounds: { left: 0, top: 925, right: 1000, bottom: 1000 } },
] as const satisfies readonly { readonly id: string; readonly label: string; readonly bounds: PageMaskBounds }[];
