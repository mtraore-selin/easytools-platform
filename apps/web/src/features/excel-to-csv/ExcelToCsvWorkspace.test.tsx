import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ExcelToCsvWorkspace } from "./ExcelToCsvWorkspace";
import { readPrintableExcel } from "../excel-to-pdf/read-printable-excel";
import { downloadBlob } from "../pdf-shared/download-blob";

vi.mock("../excel-to-pdf/read-printable-excel", () => ({ readPrintableExcel: vi.fn() }));
vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

it("affiche les feuilles et exporte uniquement la feuille choisie", async () => {
  vi.mocked(readPrintableExcel).mockResolvedValueOnce({
    uncached: true,
    sheets: [
      { name: "Sommaire", widths: [], rows: [[{ text: "Introduction" }]] },
      { name: "Mesures", widths: [], rows: [[{ text: "00127" }, { text: "12,50" }]] },
    ],
  }).mockRejectedValueOnce(new Error("Classeur illisible"));
  render(<ExcelToCsvWorkspace />);
  const input = screen.getByLabelText("Choisir un fichier XLSX");
  fireEvent.change(input, { target: { files: [new File(["x"], "notes.csv")] } });
  expect(screen.getByRole("alert")).toBeVisible();
  const file = new File(["xlsx"], "cours.xlsx");
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByRole("cell", { name: "Introduction" });
  expect(readPrintableExcel).toHaveBeenCalledWith(file, expect.any(AbortSignal), "csv");
  fireEvent.change(screen.getByRole("combobox", { name: "Feuille à exporter" }), { target: { value: "1" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Séparateur" }), { target: { value: "," } });
  expect(screen.getByRole("cell", { name: "00127" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Télécharger le CSV" }));
  const [blob, name] = vi.mocked(downloadBlob).mock.calls[0];
  expect(name).toBe("Mesures.csv");
  expect(await blob.text()).toContain('00127,"12,50"');
  fireEvent.change(screen.getByLabelText("Changer de classeur"), { target: { files: [file] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Classeur illisible");
  expect(screen.getByRole("cell", { name: "00127" })).toBeVisible();
});
