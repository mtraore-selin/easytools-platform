import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DataConversionWorkspace } from "./DataConversionWorkspace";
import { downloadBlob } from "../pdf-shared/download-blob";

vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

it("convertit un fichier importé, permet d’inverser le sens et affiche les erreurs", async () => {
  render(<DataConversionWorkspace format="xml" />);
  const file = new File(["<r/>"], "document.xml");
  Object.defineProperty(file, "arrayBuffer", { value: async () => new TextEncoder().encode("<r/>").buffer });
  fireEvent.change(screen.getByLabelText("Importer un fichier"), { target: { files: [file] } });
  const input = screen.getByRole("textbox", { name: "Entrée XML" });
  await waitFor(() => expect(input).toHaveValue("<r/>"));
  fireEvent.click(screen.getByRole("button", { name: "Convertir en JSON" }));
  expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Résultat JSON" }).value).toContain('"name": "r"');
  fireEvent.click(screen.getByRole("button", { name: "Télécharger le JSON" }));
  expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), "conversion.json");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "reverse" } });
  fireEvent.click(screen.getByRole("button", { name: "Convertir en XML" }));
  expect(screen.getByRole("alert")).toBeVisible();
  fireEvent.change(input, { target: { value: '{"a":1}' } });
  fireEvent.click(screen.getByRole("button", { name: "Convertir en XML" }));
  expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Résultat XML" }).value).toContain("<a>1</a>");
});
