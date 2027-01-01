import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { downloadBlob } from "../pdf-shared/download-blob";
import { JsonFormatWorkspace } from "./JsonFormatWorkspace";

vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

it("importe, valide, minifie et télécharge un document JSON", async () => {
  render(<JsonFormatWorkspace />);
  const source = screen.getByLabelText("JSON d’origine");
  const result = screen.getByLabelText("Résultat JSON");
  const file = new File(['{ "titre": "Été" }'], "exemple.json");
  fireEvent.change(screen.getByLabelText("Importer un fichier JSON"), { target: { files: [file] } });
  await screen.findByDisplayValue('{ "titre": "Été" }');
  fireEvent.click(screen.getByRole("button", { name: "Formater le JSON" }));
  expect(result).toHaveValue('{\n  "titre": "Été"\n}');
  const operation = screen.getByRole("combobox", { name: "Opération" });
  fireEvent.change(operation, { target: { value: "minify" } });
  expect(result).toHaveValue("");
  fireEvent.click(screen.getByRole("button", { name: "Minifier le JSON" }));
  fireEvent.click(screen.getByRole("button", { name: "Télécharger le JSON" }));
  const [blob, name] = vi.mocked(downloadBlob).mock.calls[0];
  expect(name).toBe("resultat.json");
  expect(await blob.text()).toBe('{"titre":"Été"}');

  fireEvent.change(operation, { target: { value: "validate" } });
  fireEvent.change(source, { target: { value: '{"a":}' } });
  fireEvent.click(screen.getByRole("button", { name: "Valider le JSON" }));
  expect(screen.getByRole("alert")).toHaveTextContent("JSON invalide");
  expect(screen.queryByRole("button", { name: "Télécharger le JSON" })).toBeNull();
});
