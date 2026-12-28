import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { extractPdfTextPages } from "../extract-pdf-text/infrastructure/extract-pdf-text";
import { downloadBlob } from "../pdf-shared/download-blob";
import { PdfToEpubWorkspace } from "./PdfToEpubWorkspace";

vi.mock("../extract-pdf-text/infrastructure/extract-pdf-text", () => ({ extractPdfTextPages: vi.fn() }));
vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const source = new File(["%PDF-"], "notes.pdf", { type: "application/pdf" });

it("prévisualise les pages extraites et permet de modifier le titre avant de télécharger", async () => {
  vi.mocked(extractPdfTextPages).mockImplementation(async (_file, _signal, progress) => {
    progress(3, 3);
    return { totalPages: 3, pages: [{ number: 1, text: "Début" }, { number: 3, text: "Fin ".repeat(1_300) }] };
  });
  const user = userEvent.setup();
  render(<PdfToEpubWorkspace />);
  await user.click(screen.getByRole("radio", { name: "Texte adaptable" }));
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  expect(await screen.findByText("2 pages de texte récupérées sur 3.")).toBeVisible();
  expect(screen.getByText("Début")).toBeVisible();
  expect(screen.getByRole("link", { name: /OCR/ })).toHaveAttribute("href", "/fr/outils/ocr-pdf");
  await user.selectOptions(screen.getByRole("combobox", { name: "Page du PDF" }), "1");
  expect(screen.getByText(/L’aperçu affiche le début de la page/)).toBeVisible();
  const title = screen.getByRole("textbox", { name: "Titre du livre" });
  await user.clear(title);
  await user.type(title, "Mes notes");
  await user.click(screen.getByRole("button", { name: "Télécharger le livre EPUB" }));
  expect(downloadBlob).toHaveBeenCalledWith(expect.objectContaining({ type: "application/epub+zip" }), "notes.epub");
});

it("propose l’OCR pour un document sans texte", async () => {
  vi.mocked(extractPdfTextPages).mockResolvedValue({ totalPages: 1, pages: [] });
  const user = userEvent.setup();
  render(<PdfToEpubWorkspace />);
  await user.click(screen.getByRole("radio", { name: "Texte adaptable" }));
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  expect(await screen.findByText(/Aucun texte sélectionnable trouvé/)).toBeVisible();
  expect(screen.getByRole("link", { name: /OCR/ })).toBeVisible();
  expect(screen.queryByRole("button", { name: /Télécharger/ })).toBeNull();
});

it("permet d’annuler l’extraction et de changer de document après une erreur", async () => {
  vi.mocked(extractPdfTextPages).mockImplementationOnce((_file, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })))
    .mockRejectedValueOnce(new Error("PDF illisible"));
  const user = userEvent.setup();
  render(<PdfToEpubWorkspace />);
  await user.click(screen.getByRole("radio", { name: "Texte adaptable" }));
  const dropZone = screen.getByText("Déposez un PDF ici").parentElement!;
  fireEvent.dragOver(dropZone);
  fireEvent.drop(dropZone, { dataTransfer: { files: [source, source] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF");
  fireEvent.drop(dropZone, { dataTransfer: { files: [source] } });
  await waitFor(() => expect(extractPdfTextPages).toHaveBeenCalledOnce());
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Conversion annulée.")).toBeVisible();
  await user.upload(screen.getByLabelText("Changer de PDF"), source);
  expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible");
});
