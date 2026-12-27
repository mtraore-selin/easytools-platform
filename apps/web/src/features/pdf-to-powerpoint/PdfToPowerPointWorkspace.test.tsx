import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../pdf-shared/download-blob";
import { PdfToPowerPointWorkspace } from "./PdfToPowerPointWorkspace";
import { convertPdfToPowerPoint } from "./convert-pdf-to-powerpoint";
import { fitPdfPage } from "./slide-layout";

vi.mock("./convert-pdf-to-powerpoint", () => ({ convertPdfToPowerPoint: vi.fn() }));
vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

afterEach(() => vi.resetAllMocks());

const source = new File(["%PDF-"], "cours.pdf", { type: "application/pdf" });

it("propose les pages en images pour un scan et télécharge la présentation après changement de mode", async () => {
  vi.mocked(convertPdfToPowerPoint).mockResolvedValueOnce({ blob: null, slides: [] });
  const blob = new Blob(["pptx"]);
  const { page } = fitPdfPage(400, 500);
  vi.mocked(convertPdfToPowerPoint).mockImplementationOnce(async (_file, _mode, _signal, progress) => {
    progress(2, 2);
    return {
      blob, slides: [
        { kind: "image", page, data: "data:image/png;base64,AAAA" },
        { kind: "image", page, data: "data:image/png;base64,AAAA" },
      ],
    };
  });

  const user = userEvent.setup();
  render(<PdfToPowerPointWorkspace />);
  expect(screen.getByRole("radio", { name: "Texte modifiable" })).toBeChecked();
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  expect(await screen.findByText(/Aucun texte sélectionnable trouvé/)).toBeVisible();
  await user.click(screen.getByRole("radio", { name: "Pages en images" }));
  expect(await screen.findByRole("img", { name: "Page 1 du PDF" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Diapositive suivante" }));
  expect(screen.getByRole("img", { name: "Page 2 du PDF" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Diapositive précédente" }));
  expect(screen.getByRole("img", { name: "Page 1 du PDF" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Télécharger la présentation PowerPoint" }));
  expect(downloadBlob).toHaveBeenCalledWith(blob, "cours.pptx");
});

it("permet d’annuler une conversion et d’afficher l’erreur d’un nouvel essai", async () => {
  const user = userEvent.setup();
  vi.mocked(convertPdfToPowerPoint).mockImplementationOnce((_file, _mode, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })))
    .mockRejectedValueOnce(new Error("PDF illisible"));
  render(<PdfToPowerPointWorkspace />);
  const dropZone = screen.getByText("Déposez un PDF ici").parentElement!;
  fireEvent.dragOver(dropZone);
  fireEvent.drop(dropZone, { dataTransfer: { files: [source, source] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul PDF à la fois.");
  fireEvent.drop(dropZone, { dataTransfer: { files: [source] } });
  await waitFor(() => expect(convertPdfToPowerPoint).toHaveBeenCalledOnce());
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Conversion annulée.")).toBeVisible();
  await user.upload(screen.getByLabelText("Changer de PDF"), source);
  expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible");
});
