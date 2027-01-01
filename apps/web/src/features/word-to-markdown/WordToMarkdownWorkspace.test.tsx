import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WordToMarkdownWorkspace } from "./WordToMarkdownWorkspace";
import { convertDocxToMarkdown } from "./convert-docx";
import { downloadBlob } from "../pdf-shared/download-blob";

vi.mock("./convert-docx", () => ({ convertDocxToMarkdown: vi.fn() }));
vi.mock("../pdf-shared/download-blob", () => ({ downloadBlob: vi.fn() }));

it("ouvre le Markdown modifiable et permet de télécharger le texte corrigé", async () => {
  vi.mocked(convertDocxToMarkdown).mockResolvedValueOnce({ markdown: "# Cours", hasWarnings: true })
    .mockRejectedValueOnce(new Error("Document illisible"));
  render(<WordToMarkdownWorkspace />);
  const file = new File(["docx"], "cours.docx");
  const input = screen.getByLabelText("Choisir un fichier DOCX");
  fireEvent.change(input, { target: { files: [file, file] } });
  expect(screen.getByRole("alert")).toBeVisible();
  fireEvent.change(input, { target: { files: [file] } });
  const editor = await screen.findByRole("textbox", { name: "Markdown généré" });
  expect(editor).toHaveValue("# Cours");
  fireEvent.change(editor, { target: { value: "# Cours corrigé" } });
  fireEvent.click(screen.getByRole("button", { name: "Télécharger le Markdown" }));
  const [blob, name] = vi.mocked(downloadBlob).mock.calls[0];
  expect(name).toBe("cours.md");
  expect(await blob.text()).toBe("# Cours corrigé\n");
  fireEvent.change(screen.getByLabelText("Changer de document"), { target: { files: [file] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Document illisible");
});
