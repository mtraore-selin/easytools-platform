import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openPdfPreview, type PdfPreviewPage } from "../infrastructure/pdf-preview";
import { inspectSignPdfInWorker, signPdfInWorker } from "../infrastructure/WorkerPdfSignEngine";
import { SignPdfWorkspace } from "./SignPdfWorkspace";

vi.mock("../infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
vi.mock("../infrastructure/WorkerPdfSignEngine", () => ({
  inspectSignPdfInWorker: vi.fn(),
  signPdfInWorker: vi.fn(),
}));
vi.mock("./SignatureEditor", () => ({
  SignatureEditor: ({ disabled, onApply }: {
    disabled: boolean;
    onApply: (value: { blob: Blob; width: number; height: number }) => void;
  }) => (
    <button type="button" disabled={disabled} onClick={() => onApply({
      blob: new Blob([new Uint8Array([1, 2])], { type: "image/png" }),
      width: 240,
      height: 80,
    })}>Appliquer la signature de test</button>
  ),
}));

const source = new File(["%PDF-"], "mon-document.pdf", { type: "application/pdf" });
const nextPdf = new File(["%PDF-"], "nouveau.pdf", { type: "application/pdf" });
const previewPage: PdfPreviewPage = {
  width: 400,
  height: 500,
  convertToPdfPoint: (x, y) => [x, 500 - y],
};
const open = vi.mocked(openPdfPreview);
const inspect = vi.mocked(inspectSignPdfInWorker);
const sign = vi.mocked(signPdfInWorker);
const paint = vi.fn();
const close = vi.fn();

describe("SignPdfWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    inspect.mockResolvedValue(2);
    paint.mockResolvedValue(previewPage);
    open.mockResolvedValue({ pageCount: 4, render: paint, close });
    sign.mockResolvedValue(new ArrayBuffer(16));
  });

  afterEach(() => vi.restoreAllMocks());

  it("affiche les pages, place une signature et prépare le téléchargement", async () => {
    const user = userEvent.setup();
    const createUrl = vi.spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:signature").mockReturnValueOnce("blob:resultat");
    const revokeUrl = vi.spyOn(URL, "revokeObjectURL");
    const { unmount } = render(<SignPdfWorkspace />);
    const prepare = screen.getByRole("button", { name: "Préparer le PDF" });
    expect(prepare).toBeDisabled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await screen.findByRole("img", { name: "Aperçu de la page 1" });
    expect(inspect).toHaveBeenCalledWith(source, expect.any(AbortSignal));
    expect(open).toHaveBeenCalledWith(source, expect.any(AbortSignal));
    await user.selectOptions(screen.getByRole("combobox", { name: "Page à signer" }), "2");
    const preview = await screen.findByRole("img", { name: "Aperçu de la page 2" });
    expect(paint).toHaveBeenLastCalledWith(2, preview, expect.any(AbortSignal));
    await user.click(screen.getByRole("button", { name: "Appliquer la signature de test" }));
    expect(screen.getByRole("status")).toHaveTextContent("Signature prête");

    const horizontal = screen.getByRole("slider", { name: "Position horizontale" });
    const vertical = screen.getByRole("slider", { name: "Position verticale" });
    expect(horizontal).toHaveValue("80");
    const paper = preview.parentElement!;
    vi.spyOn(paper, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 400, 500));
    fireEvent(paper, new MouseEvent("pointerdown", { bubbles: true, clientX: 110, clientY: 145, button: 0 }));
    expect(horizontal).toHaveValue("14");
    expect(vertical).toHaveValue("23");

    fireEvent.change(screen.getByRole("slider", { name: "Taille" }), { target: { value: "40" } });
    fireEvent.change(horizontal, { target: { value: "50" } });
    fireEvent.change(vertical, { target: { value: "0" } });
    await user.click(prepare);
    expect(sign).toHaveBeenCalledWith(source, expect.any(ArrayBuffer), expect.objectContaining({
      pageNumber: 2, x: 120, width: 160, angle: 0,
    }), expect.any(AbortSignal));
    const download = await screen.findByRole("link", { name: "Télécharger le PDF signé" });
    expect(download).toHaveAttribute("download", "mon-document-signe.pdf");
    expect(download).toHaveAttribute("href", "blob:resultat");
    expect(createUrl).toHaveBeenCalledTimes(2);

    await user.selectOptions(screen.getByRole("combobox", { name: "Page à signer" }), "1");
    expect(screen.queryByRole("link", { name: "Télécharger le PDF signé" })).not.toBeInTheDocument();
    expect(revokeUrl).toHaveBeenCalledWith("blob:resultat");
    unmount();
    expect(revokeUrl).toHaveBeenCalledWith("blob:signature");
    expect(close).toHaveBeenCalledOnce();
  });

  it("annule une lecture en cours, puis permet de sélectionner un autre fichier", async () => {
    const user = userEvent.setup();
    inspect.mockImplementationOnce((_file, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }));
    render(<SignPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Opération annulée."));
    expect(open).not.toHaveBeenCalled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), nextPdf);
    expect(await screen.findByText("nouveau.pdf")).toBeVisible();
  });

  it("affiche les échecs de lecture et les erreurs d’aperçu sans lancer l’export", async () => {
    const user = userEvent.setup();
    inspect.mockRejectedValueOnce(new Error("PDF illisible."));
    paint.mockRejectedValueOnce(new Error("Rendu impossible."));
    render(<SignPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), nextPdf);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible d’afficher cette page");
    expect(screen.getByRole("button", { name: "Préparer le PDF" })).toBeDisabled();
    await user.selectOptions(screen.getByRole("combobox", { name: "Page à signer" }), "2");
    expect(await screen.findByRole("img", { name: "Aperçu de la page 2" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(sign).not.toHaveBeenCalled();
  });

  it("refuse un dépôt multiple et ferme l’ancien aperçu quand le PDF change", async () => {
    const user = userEvent.setup();
    render(<SignPdfWorkspace />);
    const dropZone = screen.getByText("Déposez un fichier ici").parentElement!;
    fireEvent.drop(dropZone, { dataTransfer: { files: [source, nextPdf] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
    expect(inspect).not.toHaveBeenCalled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    const input = await screen.findByLabelText("Changer de PDF");
    await user.upload(input, nextPdf);
    expect(await screen.findByText("nouveau.pdf")).toBeVisible();
    expect(close).toHaveBeenCalledOnce();
  });
});
