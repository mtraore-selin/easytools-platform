import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { SplitPdfWorkspace } from "./SplitPdfWorkspace";
import { validateSplitFile } from "../domain/split-pdf";

async function pdfFile(name: string, pages = 4): Promise<File> {
  const document = await PDFDocument.create();
  for (let index = 0; index < pages; index += 1) document.addPage([400 + index, 700]);
  const bytes = await document.save();
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  return new File([buffer], name, { type: "application/pdf" });
}

describe("SplitPdfWorkspace", () => {
  it("explique le traitement local et décrit les deux parties", async () => {
    const user = userEvent.setup();
    render(<SplitPdfWorkspace inspectFile={validateSplitFile} />);

    expect(screen.getByText(/aucun fichier ne quitte votre appareil/i)).toBeVisible();
    await user.upload(screen.getByLabelText(/choisir un fichier pdf/i), await pdfFile("source.pdf"));

    expect(await screen.findByText(/source\.pdf.*4 pages/i)).toBeVisible();
    expect(screen.getByLabelText(/aperçu de la division/i)).toHaveTextContent(/partie 1.*pages 1 à 2/i);
    expect(screen.getByLabelText(/aperçu de la division/i)).toHaveTextContent(/partie 2.*pages 3 à 4/i);
  });

  it("permet de choisir la coupure et télécharger explicitement les deux résultats", async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    const first = new Blob(["première"], { type: "application/pdf" });
    const second = new Blob(["seconde"], { type: "application/pdf" });
    const splitEngine = {
      split: vi.fn(async (_file, _point, options) => {
        options?.onProgress?.({ completedParts: 1, totalParts: 2 });
        options?.onProgress?.({ completedParts: 2, totalParts: 2 });
        return [first, second] as const;
      }),
    };
    render(<SplitPdfWorkspace inspectFile={validateSplitFile} splitEngine={splitEngine} download={download} />);
    await user.upload(screen.getByLabelText(/choisir un fichier pdf/i), await pdfFile("Mon dossier.pdf"));
    const cutInput = await screen.findByRole("spinbutton", { name: /couper après la page/i });
    await user.clear(cutInput);
    await user.type(cutInput, "3");
    await user.click(screen.getByRole("button", { name: /diviser le pdf/i }));

    expect(splitEngine.split).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Mon dossier.pdf" }),
      3,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(await screen.findByText(/division terminée/i)).toBeVisible();
    const buttons = screen.getAllByRole("button", { name: /télécharger la partie/i });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[0]);
    await user.click(buttons[1]);
    expect(download).toHaveBeenNthCalledWith(1, first, "mon-dossier-pages-1-3.pdf");
    expect(download).toHaveBeenNthCalledWith(2, second, "mon-dossier-pages-4-4.pdf");
  });

  it("refuse un faux PDF sans lancer le moteur", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const splitEngine = { split: vi.fn() };
    render(<SplitPdfWorkspace inspectFile={validateSplitFile} splitEngine={splitEngine} />);
    await user.upload(
      screen.getByLabelText(/choisir un fichier pdf/i),
      new File(["faux"], "faux.pdf", { type: "application/pdf" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("faux.pdf n’est pas un PDF valide");
    expect(splitEngine.split).not.toHaveBeenCalled();
  });

  it("annule le moteur en cours", async () => {
    const user = userEvent.setup();
    const splitEngine = {
      split: vi.fn((_file, _point, options) => new Promise<never>((_resolve, reject) => {
        options?.signal?.addEventListener("abort", () => {
          reject(new DOMException("annulée", "AbortError"));
        });
      })),
    };
    render(<SplitPdfWorkspace inspectFile={validateSplitFile} splitEngine={splitEngine} />);
    await user.upload(screen.getByLabelText(/choisir un fichier pdf/i), await pdfFile("source.pdf"));
    await user.click(await screen.findByRole("button", { name: /diviser le pdf/i }));
    await user.click(screen.getByRole("button", { name: /annuler/i }));

    expect(await screen.findByText(/division annulée/i)).toBeVisible();
  });

  it("reste accessible après le chargement du document", async () => {
    const user = userEvent.setup();
    const { container } = render(<SplitPdfWorkspace inspectFile={validateSplitFile} />);
    await user.upload(screen.getByLabelText(/choisir un fichier pdf/i), await pdfFile("source.pdf"));
    await screen.findByRole("spinbutton", { name: /couper après la page/i });
    expect((await axe(container)).violations).toEqual([]);
  });

  it("annule la vérification précédente lors du remplacement du document", async () => {
    const user = userEvent.setup();
    const inspectFile = vi.fn((file: File, signal: AbortSignal) =>
      file.name === "lent.pdf"
        ? new Promise<never>((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(signal.reason));
          })
        : validateSplitFile(file),
    );
    render(<SplitPdfWorkspace inspectFile={inspectFile} />);
    const input = screen.getByLabelText(/choisir un fichier pdf/i);
    await user.upload(input, await pdfFile("lent.pdf"));
    await user.upload(input, await pdfFile("remplacement.pdf"));
    expect(inspectFile.mock.calls[0][1].aborted).toBe(true);
    expect(await screen.findByText(/remplacement\.pdf.*4 pages/i)).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("refuse le dépôt simultané de plusieurs PDF", async () => {
    const inspectFile = vi.fn();
    render(<SplitPdfWorkspace inspectFile={inspectFile} />);
    fireEvent.drop(screen.getByText("Déposez un fichier ici"), {
      dataTransfer: { files: [await pdfFile("a.pdf"), await pdfFile("b.pdf")] },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/un seul fichier/i);
    expect(inspectFile).not.toHaveBeenCalled();
  });
});
