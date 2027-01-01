import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { downloadBlob } from "../pdf-shared/download-blob";
import { CsvToExcelWorkspace } from "./CsvToExcelWorkspace";
import { readCsvSource } from "./read-csv";

vi.mock("./read-csv", async (importOriginal) => ({
  ...await importOriginal<typeof import("./read-csv")>(),
  readCsvSource: vi.fn(),
}));
vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

it("prévisualise le CSV, applique le séparateur choisi et génère le fichier XLSX", async () => {
  vi.mocked(readCsvSource).mockResolvedValueOnce("Référence;Quantité\n00127;8\n")
    .mockRejectedValueOnce(new Error("Fichier illisible"));
  render(<CsvToExcelWorkspace />);
  const file = new File(["csv"], "inventaire.csv");
  const input = screen.getByLabelText("Choisir un fichier CSV ou TSV");

  fireEvent.change(input, { target: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul fichier");
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByRole("cell", { name: "00127" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("2 lignes · 2 colonnes");

  const separator = screen.getByRole("combobox", { name: "Séparateur" });
  fireEvent.change(separator, { target: { value: "," } });
  expect(screen.getByRole("cell", { name: "00127;8" })).toBeVisible();
  fireEvent.change(separator, { target: { value: ";" } });
  fireEvent.click(screen.getByRole("button", { name: "Télécharger le classeur Excel" }));
  expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "inventaire.xlsx");

  fireEvent.change(screen.getByLabelText("Changer de fichier"), { target: { files: [file] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Fichier illisible");
});
