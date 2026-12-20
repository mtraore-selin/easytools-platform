import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { PdfPageMarkWorkspace } from "../../pdf-shared/ui/PdfPageMarkWorkspace";
import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import {
  inspectNumberPdfInWorker, numberPdfInWorker,
} from "../../watermark-pdf/infrastructure/WorkerPdfWatermarkEngine";
import { pageMaskPresets } from "../domain/page-mask-presets";

vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
vi.mock("../../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
vi.mock("../../watermark-pdf/infrastructure/WorkerPdfWatermarkEngine", () => ({
  inspectNumberPdfInWorker: vi.fn(),
  numberPdfInWorker: vi.fn(),
}));

const mergedPdf = {
  file: new File(["%PDF-"], "fusion.pdf", { type: "application/pdf" }),
  sources: [
    { name: "numeros.pdf", firstPage: 1, lastPage: 2 },
    { name: "entetes.pdf", firstPage: 3, lastPage: 4 },
  ],
};
const close = vi.fn();

describe("Numérotation après fusion", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(inspectNumberPdfInWorker).mockResolvedValue(4);
    vi.mocked(openPdfPreview).mockResolvedValue({
      pageCount: 4,
      render: vi.fn().mockResolvedValue({ width: 400, height: 500, convertToPdfPoint: (x: number, y: number) => [x, 500 - y] }),
      close,
    });
    vi.mocked(numberPdfInWorker).mockResolvedValue(new ArrayBuffer(16));
  });

  it("maintient les masques de chaque source et exporte directement", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<PdfPageMarkWorkspace mode="number" mergedPdf={mergedPdf} />);
    expect(screen.getByRole("button", { name: "Télécharger le PDF final" })).toBeDisabled();
    await screen.findByRole("img", { name: "Aperçu de la page 1" });
    await user.click(screen.getByRole("checkbox", { name: "Numéro en bas à gauche" }));
    const source = screen.getByRole("combobox", { name: "Fichier à nettoyer" });
    await user.selectOptions(source, "1");
    await screen.findByRole("img", { name: "Aperçu de la page 3" });

    const header = screen.getByRole("checkbox", { name: "Bande d’en-tête" });
    const footer = screen.getByRole("checkbox", { name: "Bande de pied de page" });
    await user.click(header);
    await user.click(footer);
    await user.click(footer);
    expect(footer).not.toBeChecked();
    expect(header).toBeChecked();

    await user.click(screen.getByText("Affiner les zones ou la numérotation"));
    const zone = screen.getByRole("group", { name: "Zone 1" });
    await user.click(within(zone).getByText("Ajuster la position et la taille"));
    fireEvent.change(within(zone).getByRole("slider", { name: "Bas" }), { target: { value: "10" } });
    await user.click(screen.getByRole("button", { name: "Télécharger le PDF final" }));

    expect(numberPdfInWorker).toHaveBeenCalledWith(mergedPdf.file, {
      pages: [1, 2, 3, 4], position: "bottom-center", start: 1,
      masks: [
        { bounds: pageMaskPresets[0].bounds, pages: [1, 2] },
        { bounds: { ...pageMaskPresets[1].bounds, bottom: 100 }, pages: [3, 4] },
      ],
    }, expect.any(AbortSignal));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "fusion-numerote.pdf");
    unmount();
    expect(close).toHaveBeenCalledOnce();
  });

  it("signale un PDF fusionné illisible et garde le téléchargement désactivé", async () => {
    vi.mocked(inspectNumberPdfInWorker).mockRejectedValueOnce(new Error("PDF illisible."));
    render(<PdfPageMarkWorkspace mode="number" mergedPdf={mergedPdf} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Annuler" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Télécharger le PDF final" })).toBeDisabled();
    expect(openPdfPreview).not.toHaveBeenCalled();
  });

  afterEach(() => vi.restoreAllMocks());
});
