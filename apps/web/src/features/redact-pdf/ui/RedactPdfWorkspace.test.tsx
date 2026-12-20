import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { downloadBlob } from "../../pdf-shared/download-blob";
import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { inspectRedactionPdfInWorker } from "../../watermark-pdf/infrastructure/WorkerPdfWatermarkEngine";
import { redactPdf } from "../infrastructure/redact-pdf";
import { RedactPdfWorkspace } from "./RedactPdfWorkspace";

vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
vi.mock("../../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
vi.mock("../../watermark-pdf/infrastructure/WorkerPdfWatermarkEngine", () => ({ inspectRedactionPdfInWorker: vi.fn() }));
vi.mock("../infrastructure/redact-pdf", () => ({ redactPdf: vi.fn() }));

const file = new File(["%PDF-"], "notes-confidentielles.pdf", { type: "application/pdf" });
const engine = vi.mocked(redactPdf);
const inspect = vi.mocked(inspectRedactionPdfInWorker);
const open = vi.mocked(openPdfPreview);
const preview = { pageCount: 2, render: vi.fn(), close: vi.fn() };

describe("RedactPdfWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    preview.render.mockResolvedValue({
      width: 400, height: 500, convertToPdfPoint: (x: number, y: number) => [x, 500 - y],
    });
    open.mockResolvedValue(preview);
    inspect.mockResolvedValue(2);
    engine.mockImplementation(async (_preview, _masks, _signal, onPage) => {
      onPage(1, 2);
      return new Blob([], { type: "application/pdf" });
    });
  });

  it("applique une zone réglée uniquement aux pages choisies et télécharge la copie", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<RedactPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    await screen.findByRole("img", { name: "Aperçu de la page 1" });
    const download = screen.getByRole("button", { name: "Télécharger la copie caviardée" });
    expect(download).toBeDisabled();
    const selector = screen.getByRole("combobox", { name: "Page à afficher" });
    await user.selectOptions(selector, "2");
    await screen.findByRole("img", { name: "Aperçu de la page 2" });
    await user.click(screen.getByRole("button", { name: "Ajouter une zone réglable" }));
    const pages = screen.getByRole("textbox", { name: "Pages à caviarder" });
    expect(pages).toHaveValue("2");
    fireEvent.change(pages, { target: { value: "3" } });
    expect(download).toBeDisabled();
    fireEvent.change(pages, { target: { value: "2" } });
    await user.click(download);
    expect(engine).toHaveBeenCalledWith(preview, [expect.objectContaining({ pages: [2] })],
      expect.any(AbortSignal), expect.any(Function));
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "document-caviarde.pdf");
    await user.click(screen.getByRole("button", { name: "Supprimer la zone 1" }));
    expect(download).toBeDisabled();
    unmount();
    expect(preview.close).toHaveBeenCalledOnce();
  });

  it("refuse un document lorsque les moteurs signalent des nombres de pages différents", async () => {
    const user = userEvent.setup();
    inspect.mockResolvedValueOnce(1);
    render(<RedactPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de confirmer le nombre de pages.");
    expect(preview.close).toHaveBeenCalledOnce();
    expect(engine).not.toHaveBeenCalled();
  });

  it("annule une lecture en cours et permet de choisir à nouveau le même fichier", async () => {
    const user = userEvent.setup();
    inspect.mockImplementationOnce((_file, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }));
    render(<RedactPdfWorkspace />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Opération annulée."));
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
    expect(await screen.findByRole("img", { name: "Aperçu de la page 1" })).toBeVisible();
  });
});
