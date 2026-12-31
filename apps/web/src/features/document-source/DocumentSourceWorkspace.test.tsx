import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DocumentSourceWorkspace } from "./DocumentSourceWorkspace";

it("met à jour l’aperçu et conserve le document si un import échoue", async () => {
  render(<DocumentSourceWorkspace />);
  const preview = screen.getByTitle<HTMLIFrameElement>("Aperçu du Markdown");
  const document = preview.contentDocument!;
  const target = document.createElement("main");
  target.id = "markdown-document";
  document.body.append(target);
  fireEvent.load(preview);

  const editor = screen.getByRole("textbox", { name: "Texte Markdown" });
  const action = screen.getByRole("button", { name: "Enregistrer en PDF" });
  const input = screen.getByLabelText("Importer un fichier");
  expect(action).toBeDisabled();
  fireEvent.change(editor, { target: { value: "# Brouillon" } });
  await waitFor(() => expect(target.querySelector("h1")).toHaveTextContent("Brouillon"));
  fireEvent.change(editor, { target: { value: "é".repeat(262145) } });
  expect(screen.getByRole("alert")).toHaveTextContent("512 Ko");
  expect(editor).toHaveValue("# Brouillon");

  const file = new File(["# Révision"], "cours.md");
  const bytes = new TextEncoder().encode("# Révision");
  Object.defineProperty(file, "arrayBuffer", { value: async () => bytes.buffer });
  fireEvent.change(input, { target: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul fichier");
  fireEvent.change(input, { target: { files: [file] } });
  expect(await screen.findByRole("status")).toHaveTextContent("cours.md");
  await waitFor(() => expect(target.querySelector("h1")).toHaveTextContent("Révision"));
  expect(document.title).toBe("cours");

  const print = vi.spyOn(preview.contentWindow!, "print").mockImplementation(() => undefined);
  fireEvent.click(action);
  expect(print).toHaveBeenCalledOnce();
  print.mockRestore();
  fireEvent.change(input, { target: { files: [new File(["document"], "cours.pdf")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Choisissez un fichier .md");
  expect(editor).toHaveValue("# Révision");
});
