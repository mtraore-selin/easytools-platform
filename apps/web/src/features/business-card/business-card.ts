import { PDFDocument } from "pdf-lib";

export const cardWidthMm = 85;
export const cardHeightMm = 55;
export const cardWidthPx = Math.round(cardWidthMm / 25.4 * 300);
export const cardHeightPx = Math.round(cardHeightMm / 25.4 * 300);

export const cardThemes = {
  navy: { label: "Bleu nuit", paper: "#13243a", ink: "#f6f7fb", muted: "#c5d5e5", accent: "#79dec8" },
  ivory: { label: "Ivoire", paper: "#fbf5e9", ink: "#25223a", muted: "#52485e", accent: "#8b4332" },
  teal: { label: "Vert pétrole", paper: "#143e3a", ink: "#f5f9ec", muted: "#c0dbca", accent: "#ddc786" },
} as const;

export const cardFields = [
  { key: "name", label: "Nom complet", limit: 64, example: "Camille Laurent" },
  { key: "role", label: "Fonction", limit: 72, example: "Designer indépendante" },
  { key: "company", label: "Entreprise", limit: 72, example: "Atelier Horizon" },
  { key: "email", label: "Adresse e-mail", limit: 120, example: "camille@example.com" },
  { key: "phone", label: "Téléphone", limit: 40, example: "+33 6 12 34 56 78" },
  { key: "website", label: "Site web", limit: 120, example: "atelier.example.com" },
] as const;

export type CardTheme = keyof typeof cardThemes;
export type CardDetails = Record<(typeof cardFields)[number]["key"], string>;

const exampleCard = Object.fromEntries(cardFields.map(({ key, example }) => [key, example])) as CardDetails;

export function drawBusinessCard(canvas: HTMLCanvasElement, details: CardDetails, theme: CardTheme, example: boolean) {
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return false;
  const { paper, ink, muted, accent } = cardThemes[theme];
  const card = example ? exampleCard : details;
  context.setTransform(cardWidthPx / 850, 0, 0, cardHeightPx / 550, 0, 0);
  context.fillStyle = paper;
  context.fillRect(0, 0, 850, 550);
  context.fillStyle = accent;
  context.fillRect(0, 0, 18, 550);
  context.fillRect(65, 286, 104, 4);

  context.textBaseline = "alphabetic";
  const text = (value: string, y: number, size: number, weight: number, color: string) => {
    if (!value.trim()) return;
    context.font = `${weight} ${size}px system-ui, sans-serif`;
    const availableWidth = 720;
    const width = context.measureText(value).width;
    if (width > availableWidth) {
      context.font = `${weight} ${Math.floor(size * availableWidth / width)}px system-ui, sans-serif`;
    }
    context.fillStyle = color;
    context.fillText(value, 65, y);
  };

  text(card.company.trim(), 105, 30, 650, accent);
  text(card.name.trim(), 189, 70, 750, ink);
  text(card.role.trim(), 243, 32, 500, muted);
  [card.email, card.phone, card.website].map((value) => value.trim()).filter(Boolean)
    .forEach((value, index) => text(value, 357 + index * 52, 30, 500, ink));
  return true;
}

export async function makeBusinessCardPdf(png: Blob): Promise<Blob> {
  const document = await PDFDocument.create();
  const width = cardWidthMm / 25.4 * 72;
  const height = cardHeightMm / 25.4 * 72;
  const page = document.addPage([width, height]);
  const image = await document.embedPng(await png.arrayBuffer());
  page.drawImage(image, { x: 0, y: 0, width, height });
  return new Blob([new Uint8Array(await document.save())], { type: "application/pdf" });
}
