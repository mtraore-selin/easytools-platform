import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { pdfToImages } from "../infrastructure/pdf-to-images";
import { PdfToImagesWorkspace } from "./PdfToImagesWorkspace";

vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));
vi.mock("../infrastructure/pdf-to-images", () => ({ pdfToImages: vi.fn() }));

const convert = vi.mocked(pdfToImages);
const file = new File(["pdf"], "rapport.pdf", { type: "application/pdf" });

beforeEach(() => vi.resetAllMocks());

it("convertit le format et la plage choisis, puis remet la plage à zéro au changement de PDF", async () => {
  const blob = new Blob([], { type: "application/zip" });
  convert.mockImplementation(async (_file, _format, _pages, _signal, onPage) => {
    onPage(1, 2);
    return { blob, name: "rapport-pages.zip", count: 2 };
  });
  render(<PdfToImagesWorkspace />);
  const user = userEvent.setup();
  const action = screen.getByRole("button", { name: "Convertir et télécharger" });
  expect(action).toBeDisabled();
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
  await user.selectOptions(screen.getByLabelText("Format de sortie"), "jpg");
  const pages = screen.getByLabelText("Pages à convertir");
  await user.type(pages, "2-3");
  await user.click(action);
  expect(await screen.findByText("2 images téléchargées dans un fichier ZIP.")).toBeVisible();
  expect(convert).toHaveBeenCalledWith(file, "jpg", "2-3", expect.any(AbortSignal), expect.any(Function));
  expect(downloadBlob).toHaveBeenCalledWith(blob, "rapport-pages.zip");
  await user.upload(screen.getByLabelText("Changer de PDF"), file);
  expect(pages).toHaveValue("");
});

it("refuse un dépôt multiple, affiche une erreur de conversion et permet de réessayer", async () => {
  convert.mockRejectedValueOnce(new Error("PDF illisible.")).mockResolvedValueOnce({
    blob: new Blob([], { type: "image/png" }), name: "rapport-page-001.png", count: 1,
  });
  render(<PdfToImagesWorkspace />);
  const user = userEvent.setup();
  const zone = screen.getByText("Déposez un fichier ici").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("un seul PDF");
  fireEvent.drop(zone, { dataTransfer: { files: [file] } });
  const action = screen.getByRole("button", { name: "Convertir et télécharger" });
  await user.click(action);
  expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
  await user.click(action);
  expect(await screen.findByText("Image téléchargée.")).toBeVisible();
});

it("annule une conversion en cours", async () => {
  convert.mockImplementation((_file, _format, _pages, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
  render(<PdfToImagesWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), file);
  await user.click(screen.getByRole("button", { name: "Convertir et télécharger" }));
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Conversion annulée.")).toBeVisible();
  expect(downloadBlob).not.toHaveBeenCalled();
});
