import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { ocrPdf } from "../infrastructure/ocr-pdf";
import { OcrPdfWorkspace } from "./OcrPdfWorkspace";

vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
vi.mock("../infrastructure/ocr-pdf", () => ({ ocrPdf: vi.fn() }));

const file = new File(["%PDF-"], "scan.pdf", { type: "application/pdf" });
const engine = vi.mocked(ocrPdf);

describe("OcrPdfWorkspace", () => {
  beforeEach(() => vi.resetAllMocks());

  it("utilise la langue choisie et télécharge la copie reconnue", async () => {
    const user = userEvent.setup();
    const blob = new Blob([], { type: "application/pdf" });
    engine.mockResolvedValueOnce({ blob, recognized: 1, alreadySearchable: 1, total: 3 });
    render(<OcrPdfWorkspace />);
    const start = screen.getByRole("button", { name: "Reconnaître le texte et télécharger" });
    expect(start).toBeDisabled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    await user.selectOptions(screen.getByRole("combobox", { name: "Langue du document" }), "eng");
    await user.click(start);
    expect(engine).toHaveBeenCalledWith(file, "eng", expect.any(AbortSignal), expect.any(Function));
    expect(downloadBlob).toHaveBeenCalledWith(blob, "scan-ocr.pdf");
    expect(screen.getByRole("status")).toHaveTextContent("Aucun texte reconnu sur 1 page.");
  });

  it("annule une reconnaissance et signale un PDF déjà consultable", async () => {
    const user = userEvent.setup();
    engine.mockImplementationOnce((_file, _language, signal, onPage) => new Promise((_resolve, reject) => {
      onPage(1, 2);
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })).mockResolvedValueOnce({ blob: null, recognized: 0, alreadySearchable: 2, total: 2 });
    render(<OcrPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    const start = screen.getByRole("button", { name: "Reconnaître le texte et télécharger" });
    await user.click(start);
    expect(screen.getByRole("status")).toHaveTextContent("Analyse de la page 1 sur 2");
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Reconnaissance annulée."));
    await user.click(start);
    expect(screen.getByRole("status")).toHaveTextContent("Ce PDF contient déjà du texte sélectionnable");
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it("refuse plusieurs fichiers et signale un échec du moteur", async () => {
    const user = userEvent.setup();
    engine.mockRejectedValueOnce(new Error("PDF illisible."));
    render(<OcrPdfWorkspace />);
    fireEvent.drop(screen.getByText("Déposez un fichier ici").parentElement!, { dataTransfer: { files: [file, file] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    await user.click(screen.getByRole("button", { name: "Reconnaître le texte et télécharger" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
  });
});
