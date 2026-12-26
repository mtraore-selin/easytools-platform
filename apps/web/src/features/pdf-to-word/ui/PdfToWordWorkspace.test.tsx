import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { convertPdfToVisualWord } from "../infrastructure/convert-pdf-to-visual-word";
import { convertPdfToWord } from "../infrastructure/convert-pdf-to-word";
import { PdfToWordWorkspace } from "./PdfToWordWorkspace";

vi.mock("../infrastructure/convert-pdf-to-word", () => ({ convertPdfToWord: vi.fn() }));
vi.mock("../infrastructure/convert-pdf-to-visual-word", () => ({ convertPdfToVisualWord: vi.fn() }));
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
  await user.click(screen.getByRole("radio", { name: "Modifier le texte" }));
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), pdf);
  expect(await screen.findByRole("textbox", { name: "Aperçu du texte" })).toHaveValue("Notes de test");
  expect(screen.getByText(/L’aperçu affiche le début du document/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Télécharger le document Word" }));
  expect(downloadBlob).toHaveBeenCalledWith(blob, "notes.docx");
  await user.upload(screen.getByLabelText("Changer de PDF"), pdf);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Préparation de la page 1 sur 2");
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Conversion annulée.")).toBeVisible();
  expect(screen.getByLabelText("Changer de PDF")).toBeEnabled();
});

it("signale le dépôt multiple et l’échec de lecture d’un PDF", async () => {
  const user = userEvent.setup();
  convert.mockRejectedValueOnce(new Error("PDF illisible."));
  render(<PdfToWordWorkspace />);
  await user.click(screen.getByRole("radio", { name: "Modifier le texte" }));
  fireEvent.drop(screen.getByText("Déposez un PDF ici").parentElement!, {
    dataTransfer: { files: [pdf, pdf] },
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF");
  expect(convert).not.toHaveBeenCalled();
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), pdf);
  expect(await screen.findByText("PDF illisible.")).toBeVisible();
});

it("prépare l’export visuel par défaut et recharge le même PDF en mode texte", async () => {
  const visual = vi.mocked(convertPdfToVisualWord);
  visual.mockResolvedValue({ blob: new Blob(["Word"]), preview: new Blob(["PNG"]), totalPages: 2 });
  convert.mockResolvedValue({ blob: null, preview: "", previewTruncated: false, pagesWithText: 0, totalPages: 2 });
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  const user = userEvent.setup();
  render(<PdfToWordWorkspace />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), pdf);
  expect(await screen.findByRole("img", { name: "Première page du document Word" })).toHaveAttribute("src", "blob:easytools-test");
  expect(screen.getByRole("status")).toHaveTextContent("Document Word prêt · 2 pages.");
  await user.click(screen.getByRole("radio", { name: "Modifier le texte" }));
  expect(await screen.findByText("Aucun texte sélectionnable trouvé dans ce PDF.")).toBeVisible();
  expect(visual).toHaveBeenCalledWith(pdf, expect.any(AbortSignal), expect.any(Function));
  expect(convert).toHaveBeenCalledWith(pdf, expect.any(AbortSignal), expect.any(Function));
  expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
  revoke.mockRestore();
});
