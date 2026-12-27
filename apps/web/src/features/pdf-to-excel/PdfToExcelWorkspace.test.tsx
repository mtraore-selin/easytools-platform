import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../pdf-shared/download-blob";
import { convertPdfToExcel } from "./convert-pdf-to-excel";
import { PdfToExcelWorkspace } from "./PdfToExcelWorkspace";

vi.mock("./convert-pdf-to-excel", () => ({ convertPdfToExcel: vi.fn() }));
vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const source = new File(["%PDF-"], "notes.pdf", { type: "application/pdf" });

it("affiche les feuilles et télécharge un classeur dans son intégralité", async () => {
  const user = userEvent.setup();
  const blob = new Blob(["classeur"]);
  vi.mocked(convertPdfToExcel).mockImplementation(async (_file, _signal, progress) => {
    progress(2, 3);
    return {
      blob, pagesWithText: 2, tables: [
        { name: "Page 1 - Tableau 1", rows: [["Une cellule"]] },
        { name: "Page 3 - Tableau 1", rows: Array.from({ length: 13 }, (_, index) => [`Cellule ${index + 1}`]) },
      ],
    };
  });
  render(<PdfToExcelWorkspace />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  expect(await screen.findByText("2 tableaux détectés.")).toBeVisible();
  expect(screen.getByRole("cell", { name: "Une cellule" })).toBeVisible();
  await user.selectOptions(screen.getByRole("combobox", { name: "Feuille à afficher" }), "1");
  expect(screen.getByRole("cell", { name: "Cellule 12" })).toBeVisible();
  expect(screen.queryByRole("cell", { name: "Cellule 13" })).toBeNull();
  expect(screen.getByText(/12 premières lignes sur 13/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Télécharger le classeur Excel" }));
  expect(downloadBlob).toHaveBeenCalledWith(blob, "notes.xlsx");
});

it("propose l’OCR pour un PDF sans texte et permet de charger un autre fichier", async () => {
  vi.mocked(convertPdfToExcel).mockResolvedValueOnce({ blob: null, tables: [], pagesWithText: 0 })
    .mockResolvedValueOnce({ blob: null, tables: [], pagesWithText: 1 });
  const user = userEvent.setup();
  render(<PdfToExcelWorkspace />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  expect(await screen.findByRole("link", { name: /OCR/ })).toHaveAttribute("href", "/fr/outils/ocr-pdf");
  await user.upload(screen.getByLabelText("Changer de PDF"), source);
  expect(await screen.findByText("Aucun tableau à colonnes régulières détecté.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Télécharger le classeur Excel" })).toBeNull();
});

it("permet d’annuler l’analyse et affiche les erreurs d’un nouvel essai", async () => {
  const user = userEvent.setup();
  vi.mocked(convertPdfToExcel).mockImplementationOnce((_file, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })))
    .mockRejectedValueOnce(new Error("PDF illisible"));
  render(<PdfToExcelWorkspace />);
  const dropZone = screen.getByText("Déposez un PDF ici").parentElement!;
  fireEvent.dragOver(dropZone);
  fireEvent.drop(dropZone, { dataTransfer: { files: [source, source] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
  fireEvent.drop(dropZone, { dataTransfer: { files: [source] } });
  await waitFor(() => expect(convertPdfToExcel).toHaveBeenCalledOnce());
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Conversion annulée.")).toBeVisible();
  await user.upload(screen.getByLabelText("Changer de PDF"), source);
  expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible");
});
