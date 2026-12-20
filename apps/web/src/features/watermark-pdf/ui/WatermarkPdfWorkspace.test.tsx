import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openPdfPreview, type PdfPreviewPage } from "../../sign-pdf/infrastructure/pdf-preview";
import { inspectWatermarkPdfInWorker, watermarkPdfInWorker } from "../infrastructure/WorkerPdfWatermarkEngine";
import { createWatermarkRaster, encodeWatermark } from "./watermark-raster";
import { WatermarkPdfWorkspace } from "./WatermarkPdfWorkspace";

vi.mock("../../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
vi.mock("../infrastructure/WorkerPdfWatermarkEngine", () => ({
  inspectWatermarkPdfInWorker: vi.fn(),
  watermarkPdfInWorker: vi.fn(),
}));
vi.mock("./watermark-raster", () => ({
  createWatermarkRaster: vi.fn(),
  encodeWatermark: vi.fn(),
}));

const source = new File(["%PDF-"], "rapport.pdf", { type: "application/pdf" });
const replacement = new File(["%PDF-"], "nouveau.pdf", { type: "application/pdf" });
const previewPage: PdfPreviewPage = {
  width: 400,
  height: 500,
  convertToPdfPoint: (x, y) => [x, 500 - y],
};
const open = vi.mocked(openPdfPreview);
const inspect = vi.mocked(inspectWatermarkPdfInWorker);
const addWatermark = vi.mocked(watermarkPdfInWorker);
const rasterize = vi.mocked(createWatermarkRaster);
const encode = vi.mocked(encodeWatermark);
const paint = vi.fn();
const close = vi.fn();
const png = new ArrayBuffer(16);

describe("WatermarkPdfWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    inspect.mockResolvedValue(4);
    paint.mockResolvedValue(previewPage);
    open.mockResolvedValue({ pageCount: 4, render: paint, close });
    addWatermark.mockResolvedValue(new ArrayBuffer(32));
    rasterize.mockImplementation((label) => label.trim() ? {
      canvas: document.createElement("canvas"),
      width: 300,
      height: 100,
      url: "data:image/png;base64,AAAA",
    } : null);
    encode.mockResolvedValue(png);
  });

  afterEach(() => vi.restoreAllMocks());

  it("affiche les réglages, vérifie les plages et exporte uniquement les pages choisies", async () => {
    const user = userEvent.setup();
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:rapport");
    const revokeUrl = vi.spyOn(URL, "revokeObjectURL");
    const { unmount } = render(<WatermarkPdfWorkspace />);
    const prepare = screen.getByRole("button", { name: "Préparer le PDF" });
    expect(prepare).toBeDisabled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    expect(await screen.findByRole("img", { name: "Aperçu de la page 1" })).toBeVisible();
    expect(inspect).toHaveBeenCalledWith(source, expect.any(AbortSignal));
    expect(open).toHaveBeenCalledWith(source, expect.any(AbortSignal));

    const text = screen.getByRole("textbox", { name: "Texte du filigrane" });
    await user.clear(text);
    expect(prepare).toBeDisabled();
    await user.type(text, "DOCUMENT DE TEST");
    fireEvent.change(screen.getByRole("slider", { name: "Inclinaison" }), { target: { value: "-45" } });
    fireEvent.change(screen.getByRole("slider", { name: "Opacité" }), { target: { value: "45" } });
    expect(rasterize).toHaveBeenLastCalledWith("DOCUMENT DE TEST", -45);
    await user.selectOptions(screen.getByRole("combobox", { name: "Position" }), "top-right");
    await user.click(screen.getByRole("radio", { name: "Pages sélectionnées" }));
    expect(prepare).toBeDisabled();
    const selection = screen.getByRole("textbox", { name: "Pages à marquer" });
    await user.type(selection, "5");
    expect(selection).toHaveAttribute("aria-invalid", "true");
    expect(prepare).toBeDisabled();
    await user.clear(selection);
    await user.type(selection, "1, 3-4");
    await user.selectOptions(screen.getByRole("combobox", { name: "Page de l’aperçu" }), "2");
    expect(await screen.findByText("Cette page ne fait pas partie de la sélection.")).toBeVisible();
    expect(prepare).toBeEnabled();

    await user.click(prepare);
    expect(addWatermark).toHaveBeenCalledWith(source, png, {
      pages: [1, 3, 4], position: "top-right", opacity: 0.45,
    }, expect.any(AbortSignal));
    const link = await screen.findByRole("link", { name: "Télécharger le PDF avec filigrane" });
    expect(link).toHaveAttribute("download", "rapport-filigrane.pdf");
    expect(link).toHaveAttribute("href", "blob:rapport");
    expect(createUrl).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("3 pages avec filigrane.");
    await user.click(screen.getByRole("radio", { name: "Toutes les pages" }));
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(revokeUrl).toHaveBeenCalledWith("blob:rapport");
    unmount();
    expect(close).toHaveBeenCalledOnce();
  });

  it("annule une lecture en cours et accepte ensuite un autre fichier", async () => {
    const user = userEvent.setup();
    inspect.mockImplementationOnce((_file, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }));
    render(<WatermarkPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Opération annulée."));
    expect(open).not.toHaveBeenCalled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), replacement);
    expect(await screen.findByText("nouveau.pdf")).toBeVisible();
  });

  it("signale les échecs de lecture, d’aperçu et d’export et permet de réessayer", async () => {
    const user = userEvent.setup();
    inspect.mockRejectedValueOnce(new Error("PDF illisible."));
    paint.mockRejectedValueOnce(new Error("Erreur de rendu."));
    addWatermark.mockRejectedValueOnce(new Error("Export impossible."));
    render(<WatermarkPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), replacement);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible d’afficher cette page");
    const prepare = screen.getByRole("button", { name: "Préparer le PDF" });
    expect(prepare).toBeDisabled();
    expect(addWatermark).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByRole("combobox", { name: "Page de l’aperçu" }), "2");
    expect(await screen.findByRole("img", { name: "Aperçu de la page 2" })).toBeVisible();
    await user.click(prepare);
    expect(await screen.findByRole("alert")).toHaveTextContent("Export impossible.");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await user.click(prepare);
    expect(await screen.findByRole("link", { name: "Télécharger le PDF avec filigrane" })).toBeVisible();
    expect(addWatermark).toHaveBeenLastCalledWith(replacement, png, {
      pages: [1, 2, 3, 4], position: "center", opacity: 0.3,
    }, expect.any(AbortSignal));
  });

  it("refuse un dépôt multiple et ferme l’ancien aperçu au remplacement du PDF", async () => {
    const user = userEvent.setup();
    render(<WatermarkPdfWorkspace />);
    fireEvent.drop(screen.getByText("Déposez un fichier ici").parentElement!, {
      dataTransfer: { files: [source, replacement] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
    expect(inspect).not.toHaveBeenCalled();
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await user.upload(await screen.findByLabelText("Changer de PDF"), replacement);
    expect(await screen.findByText("nouveau.pdf")).toBeVisible();
    expect(close).toHaveBeenCalledOnce();
  });
});
