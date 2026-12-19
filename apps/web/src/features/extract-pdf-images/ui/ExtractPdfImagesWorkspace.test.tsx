import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { extractPdfImages } from "../infrastructure/extract-pdf-images";
import { ExtractPdfImagesWorkspace } from "./ExtractPdfImagesWorkspace";

vi.mock("../infrastructure/extract-pdf-images", () => ({ extractPdfImages: vi.fn() }));

const engine = vi.mocked(extractPdfImages);
const file = new File(["%PDF-"], "rapport.pdf", { type: "application/pdf" });

describe("ExtractPdfImagesWorkspace", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("affiche les images récupérées et libère leur URL au remplacement", async () => {
    const user = userEvent.setup();
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    engine.mockResolvedValueOnce({
      images: [{ blob: new Blob([], { type: "image/png" }), page: 2, width: 20, height: 15 }],
      omitted: 1,
      limited: false,
    }).mockResolvedValueOnce({ images: [], omitted: 0, limited: false });
    render(<ExtractPdfImagesWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    const link = await screen.findByRole("link", { name: "Télécharger l’image 1" });
    expect(link).toHaveAttribute("download", "rapport-page-2-image-1.png");
    expect(screen.getByRole("status")).toHaveTextContent("Certaines images n’ont pas pu être exportées.");
    await user.upload(screen.getByLabelText("Changer de PDF"), file);
    expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
    expect(screen.getByRole("status")).toHaveTextContent("Aucune image compatible trouvée.");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("permet d’annuler une extraction et de réessayer après une erreur", async () => {
    const user = userEvent.setup();
    engine.mockImplementationOnce((_file, signal, onPage) => new Promise((_resolve, reject) => {
      onPage(1, 5);
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    })).mockRejectedValueOnce(new Error("PDF illisible."));
    render(<ExtractPdfImagesWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    expect(screen.getByRole("status")).toHaveTextContent("Analyse de la page 1 sur 5");
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Extraction annulée."));
    await user.upload(screen.getByLabelText("Changer de PDF"), file);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
  });

  it("refuse plusieurs fichiers déposés en même temps", () => {
    render(<ExtractPdfImagesWorkspace />);
    fireEvent.drop(screen.getByText("Déposez un fichier ici").parentElement!, {
      dataTransfer: { files: [file, file] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
    expect(engine).not.toHaveBeenCalled();
  });
});
