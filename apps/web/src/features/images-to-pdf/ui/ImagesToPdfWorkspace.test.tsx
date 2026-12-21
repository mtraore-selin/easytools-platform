import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { downloadBlob } from "../../pdf-shared/download-blob";
import { imagesToPdfInWorker } from "../infrastructure/images-to-pdf-in-worker";
import { ImagesToPdfWorkspace } from "./ImagesToPdfWorkspace";

vi.mock("../infrastructure/images-to-pdf-in-worker", () => ({ imagesToPdfInWorker: vi.fn() }));
vi.mock("../../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

const convert = vi.mocked(imagesToPdfInWorker);
const portrait = new File(["image1"], "portrait.jpg", { type: "image/jpeg" });
const landscape = new File(["image2"], "paysage.png", { type: "image/png" });

beforeEach(() => vi.resetAllMocks());

it("réorganise la sélection et télécharge le PDF dans cet ordre", async () => {
  convert.mockImplementation(async (_files, _signal, onProgress) => {
    onProgress(1);
    onProgress(2);
    return new ArrayBuffer(8);
  });
  render(<ImagesToPdfWorkspace />);
  const user = userEvent.setup();
  const create = screen.getByRole("button", { name: "Créer et télécharger le PDF" });
  expect(create).toBeDisabled();
  await user.upload(screen.getByLabelText("Choisir des images"), [portrait, landscape]);
  await user.click(screen.getByRole("button", { name: "Monter paysage.png" }));
  const list = screen.getByRole("list", { name: "Ordre des pages" });
  expect(within(list).getAllByRole("listitem")[0]).toHaveTextContent("paysage.png");
  await user.click(create);
  expect(await screen.findByText("PDF de 2 pages téléchargé.")).toBeVisible();
  expect(convert).toHaveBeenCalledWith([landscape, portrait], expect.any(AbortSignal), expect.any(Function));
  expect(downloadBlob).toHaveBeenCalledWith(expect.objectContaining({ type: "application/pdf", size: 8 }), "images.pdf");
});

it("conserve la sélection après un dépôt invalide et permet de retirer une image illisible", async () => {
  convert.mockRejectedValue(new Error("Image illisible."));
  render(<ImagesToPdfWorkspace />);
  const user = userEvent.setup();
  const zone = screen.getByText("Déposez vos images ici").parentElement!;
  fireEvent.drop(zone, { dataTransfer: { files: [portrait] } });
  fireEvent.drop(zone, { dataTransfer: { files: [new File(["document"], "rapport.pdf")] } });
  expect(screen.getByRole("alert")).toHaveTextContent("rapport.pdf");
  const create = screen.getByRole("button", { name: "Créer et télécharger le PDF" });
  await user.click(create);
  expect(await screen.findByRole("alert")).toHaveTextContent("Image illisible.");
  await user.click(screen.getByRole("button", { name: "Retirer portrait.jpg" }));
  expect(create).toBeDisabled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(downloadBlob).not.toHaveBeenCalled();
});

it("peut annuler une conversion", async () => {
  convert.mockImplementation((_files, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
  render(<ImagesToPdfWorkspace />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText("Choisir des images"), portrait);
  await user.click(screen.getByRole("button", { name: "Créer et télécharger le PDF" }));
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Création annulée.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Créer et télécharger le PDF" })).toBeEnabled();
  expect(downloadBlob).not.toHaveBeenCalled();
});
