import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { extractPdfText } from "../infrastructure/extract-pdf-text";
import { ExtractPdfTextWorkspace } from "./ExtractPdfTextWorkspace";

vi.mock("../infrastructure/extract-pdf-text", () => ({ extractPdfText: vi.fn() }));
vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

const engine = vi.mocked(extractPdfText);
const file = new File(["%PDF-"], "notes.pdf", { type: "application/pdf" });

describe("ExtractPdfTextWorkspace", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("affiche le résultat sélectionnable et prépare un téléchargement TXT", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("Presse-papiers indisponible"));
    engine.mockResolvedValueOnce({ text: "Révision", pagesWithText: 1, totalPages: 2 });
    render(<ExtractPdfTextWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    const preview = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Texte extrait" });
    expect(preview).toHaveValue("Révision");
    await user.click(screen.getByRole("button", { name: "Copier le texte" }));
    expect(await screen.findByText(/Texte sélectionné/)).toBeVisible();
    expect(preview.selectionEnd).toBe("Révision".length);
    await user.click(screen.getByRole("button", { name: "Télécharger le .txt" }));
    expect(downloadBlob).toHaveBeenCalledWith(expect.objectContaining({ type: "text/plain;charset=utf-8" }), "notes.txt");
  });

  it("annule une extraction et explique un résultat vide", async () => {
    const user = userEvent.setup();
    engine.mockImplementationOnce((_file, signal, onPage) => new Promise((_resolve, reject) => {
      onPage(1, 2);
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })).mockResolvedValueOnce({ text: "", pagesWithText: 0, totalPages: 2 });
    render(<ExtractPdfTextWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    expect(screen.getByRole("status")).toHaveTextContent("Analyse de la page 1 sur 2");
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Extraction annulée."));
    await user.upload(screen.getByLabelText("Changer de PDF"), file);
    expect(screen.getByRole("status")).toHaveTextContent("Aucun texte sélectionnable trouvé.");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("refuse plusieurs PDF déposés et affiche un échec de lecture", async () => {
    const user = userEvent.setup();
    engine.mockRejectedValueOnce(new Error("PDF illisible."));
    render(<ExtractPdfTextWorkspace />);
    fireEvent.drop(screen.getByText("Déposez un fichier ici").parentElement!, {
      dataTransfer: { files: [file, file] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
    expect(engine).not.toHaveBeenCalled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
  });
});
