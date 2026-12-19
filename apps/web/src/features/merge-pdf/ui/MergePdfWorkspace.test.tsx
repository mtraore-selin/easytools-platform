import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { PDFDocument } from "pdf-lib";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MergePdfWorkspace } from "./MergePdfWorkspace";

async function pdfFile(name: string): Promise<File> {
  const document = await PDFDocument.create();
  document.addPage();
  const bytes = await document.save();
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new File([buffer], name, { type: "application/pdf" });
}

describe("MergePdfWorkspace", () => {
  afterEach(() => vi.restoreAllMocks());

  it("explique que le traitement reste local", () => {
    render(<MergePdfWorkspace />);
    expect(screen.getByText(/aucun fichier ne quitte votre appareil/i)).toBeVisible();
  });

  it("signale un fichier survolant la zone puis l’ajoute au dépôt", async () => {
    render(<MergePdfWorkspace />);
    const zone = screen.getByText("Glissez vos PDF ici").closest(".drop-zone")!;
    const dataTransfer = { types: ["Files"], files: [await pdfFile("alpha.pdf")] };
    fireEvent.dragOver(zone, { dataTransfer });
    expect(screen.getByText("Relâchez pour ajouter vos fichiers")).toBeVisible();
    fireEvent.dragLeave(zone);
    expect(screen.getByText("Glissez vos PDF ici")).toBeVisible();

    fireEvent.dragOver(zone, { dataTransfer });
    fireEvent.drop(zone, { dataTransfer });
    expect(screen.getByText("Glissez vos PDF ici")).toBeVisible();
    expect(screen.getByText("alpha.pdf")).toBeVisible();
    expect(screen.getByRole("button", { name: /fusionner/i })).toBeDisabled();
  });

  it("permet d'ajouter, réordonner et retirer des fichiers", async () => {
    const user = userEvent.setup();
    render(<MergePdfWorkspace />);

    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), [
      await pdfFile("alpha.pdf"),
      await pdfFile("beta.pdf"),
    ]);

    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("alpha.pdf");
    await user.click(screen.getByRole("button", { name: /descendre alpha\.pdf/i }));
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("beta.pdf");
    await user.click(screen.getByRole("button", { name: /retirer beta\.pdf/i }));
    expect(screen.queryByText("beta.pdf")).not.toBeInTheDocument();
  });

  it("affiche les petits fichiers en Ko au lieu de les arrondir à 0 Mo", async () => {
    const user = userEvent.setup();
    render(<MergePdfWorkspace />);
    const smallPdf = new File([new Uint8Array(38 * 1024)], "petit.pdf", {
      type: "application/pdf",
    });

    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), smallPdf);

    expect(screen.getByText("38 Ko")).toBeVisible();
  });

  it("fusionne et télécharge une sélection valide", async () => {
    const user = userEvent.setup();
    const download = vi.fn();
    const mergeEngine = {
      merge: vi.fn(async (_files, options) => {
        options?.onProgress?.({ completedDocuments: 2, totalDocuments: 2 });
        return new Blob(["résultat"], { type: "application/pdf" });
      }),
    };
    render(<MergePdfWorkspace mergeEngine={mergeEngine} download={download} />);

    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), [
      await pdfFile("alpha.pdf"),
      await pdfFile("beta.pdf"),
    ]);
    await user.click(screen.getByRole("button", { name: /fusionner 2 pdf/i }));

    expect(await screen.findByText(/fusion terminée : 2 pages/i)).toBeVisible();
    expect(mergeEngine.merge).toHaveBeenCalledOnce();
    expect(download).toHaveBeenCalledOnce();
  });

  it("présente une erreur sans planter pour un faux PDF", async () => {
    const user = userEvent.setup({ applyAccept: false });
    render(<MergePdfWorkspace />);
    const fake = new File(["contenu invalide"], "faux.pdf", { type: "application/pdf" });

    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), [
      fake,
      await pdfFile("valide.pdf"),
    ]);
    await user.click(screen.getByRole("button", { name: /fusionner 2 pdf/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("faux.pdf n’est pas un PDF valide");
    expect(screen.getByRole("status")).toHaveTextContent("ne peut pas démarrer");
  });

  it("affiche une erreur moteur compréhensible", async () => {
    const user = userEvent.setup();
    const mergeEngine = { merge: vi.fn().mockRejectedValue(new Error("échec")) };
    render(<MergePdfWorkspace mergeEngine={mergeEngine} />);
    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), [
      await pdfFile("alpha.pdf"),
      await pdfFile("beta.pdf"),
    ]);
    await user.click(screen.getByRole("button", { name: /fusionner 2 pdf/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/erreur inattendue/i);
  });

  it("réordonne aussi par glisser-déposer", async () => {
    const user = userEvent.setup();
    render(<MergePdfWorkspace />);
    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), [
      await pdfFile("alpha.pdf"),
      await pdfFile("beta.pdf"),
    ]);
    const items = screen.getAllByRole("listitem");
    fireEvent.dragStart(items[1]);
    fireEvent.dragOver(items[0]);
    fireEvent.drop(items[0]);
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("beta.pdf");
  });

  it("n'a pas de violation d'accessibilité détectable", async () => {
    const user = userEvent.setup();
    const { container } = render(<MergePdfWorkspace />);
    await user.upload(screen.getByLabelText(/choisir des fichiers pdf/i), [
      await pdfFile("alpha.pdf"),
      await pdfFile("beta.pdf"),
    ]);
    expect((await axe(container)).violations).toEqual([]);
  });
});
