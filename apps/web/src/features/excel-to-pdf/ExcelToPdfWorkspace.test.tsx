import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ExcelToPdfWorkspace } from "./ExcelToPdfWorkspace";
import { readPrintableExcel } from "./read-printable-excel";

vi.mock("./read-printable-excel", () => ({ readPrintableExcel: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const source = new File(["xlsx"], "inventaire.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

it("actualise l’aperçu selon les feuilles cochées et imprime la sélection", async () => {
  vi.mocked(readPrintableExcel).mockResolvedValue({
    sheets: [
      { name: "Inventaire", widths: [15], rows: [[{ text: "Abricots" }]] },
      { name: "Règlements", widths: [12], rows: [[{ text: "12,50" }]] },
    ],
    uncached: true,
  });
  const user = userEvent.setup();
  render(<ExcelToPdfWorkspace />);
  const frame = screen.getByTitle("Aperçu du classeur Excel") as HTMLIFrameElement;
  frame.contentDocument!.body.innerHTML = '<style id="excel-page-style"></style><main id="excel-content"></main>';
  const print = vi.spyOn(frame.contentWindow!, "print").mockImplementation(() => undefined);
  fireEvent.load(frame);
  await user.upload(screen.getByLabelText("Choisir un fichier XLSX"), source);
  expect(await screen.findByText("2 feuilles à imprimer.")).toBeVisible();
  expect(frame.contentDocument!.body).toHaveTextContent("Abricots");
  expect(screen.getByText(/Une cellule sans résultat enregistré reste vide/)).toBeVisible();

  await user.click(screen.getByRole("checkbox", { name: "Règlements" }));
  expect(frame.contentDocument!.body).not.toHaveTextContent("12,50");
  const button = screen.getByRole("button", { name: "Enregistrer en PDF" });
  await user.click(button);
  expect(print).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("checkbox", { name: "Inventaire" }));
  expect(button).toBeDisabled();
});

it("gère les dépôts multiples et permet de changer de classeur après une erreur", async () => {
  vi.mocked(readPrintableExcel).mockRejectedValueOnce(new Error("Classeur illisible"));
  const user = userEvent.setup();
  render(<ExcelToPdfWorkspace />);
  const dropZone = screen.getByText("Déposez un XLSX ici").parentElement!;
  fireEvent.dragOver(dropZone);
  fireEvent.drop(dropZone, { dataTransfer: { files: [source, source] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul classeur");
  fireEvent.drop(dropZone, { dataTransfer: { files: [source] } });
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Classeur illisible"));
  vi.mocked(readPrintableExcel).mockResolvedValueOnce({ sheets: [{ name: "Feuille", rows: [[{ text: "A" }]], widths: [12] }], uncached: false });
  await user.upload(screen.getByLabelText("Changer de classeur"), source);
  expect(await screen.findByText("1 feuille à imprimer.")).toBeVisible();
});
