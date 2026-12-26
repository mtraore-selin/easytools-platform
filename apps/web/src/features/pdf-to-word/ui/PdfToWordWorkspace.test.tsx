import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { convertPdfToWord } from "../infrastructure/convert-pdf-to-word";
import { PdfToWordWorkspace } from "./PdfToWordWorkspace";

vi.mock("../infrastructure/convert-pdf-to-word", () => ({ convertPdfToWord: vi.fn() }));
vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
const convert = vi.mocked(convertPdfToWord);
const pdf = new File(["%PDF-"], "notes.pdf", { type: "application/pdf" });

beforeEach(() => vi.resetAllMocks());

it("remplace le résultat précédent et annule une nouvelle conversion en cours", async () => {
  const blob = new Blob(["document Word"]);
  convert.mockResolvedValueOnce({ blob, preview: "Notes de test", previewTruncated: true, pagesWithText: 1, totalPages: 1 });
  convert.mockImplementationOnce((_file, signal, onPage) => new Promise((_resolve, reject) => {
    onPage(1, 2);
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  const user = userEvent.setup();
  render(<PdfToWordWorkspace />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), pdf);
  expect(await screen.findByRole("textbox", { name: "Aperçu du texte" })).toHaveValue("Notes de test");
  expect(screen.getByText(/L’aperçu affiche le début du document/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Télécharger le document Word" }));
  expect(downloadBlob).toHaveBeenCalledWith(blob, "notes.docx");
  await user.upload(screen.getByLabelText("Changer de PDF"), pdf);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Analyse de la page 1 sur 2");
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Conversion annulée.")).toBeVisible();
  expect(screen.getByLabelText("Changer de PDF")).toBeEnabled();
});

it("signale le dépôt multiple et l’échec de lecture d’un PDF", async () => {
  const user = userEvent.setup();
  convert.mockRejectedValueOnce(new Error("PDF illisible."));
  render(<PdfToWordWorkspace />);
  fireEvent.drop(screen.getByText("Déposez un PDF ici").parentElement!, {
    dataTransfer: { files: [pdf, pdf] },
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF");
  expect(convert).not.toHaveBeenCalled();
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), pdf);
  expect(await screen.findByText("PDF illisible.")).toBeVisible();
});
