import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LatexWorkspace } from "./LatexWorkspace";
import { compileLatex } from "./compile-latex";

vi.mock("./compile-latex", () => ({ compileLatex: vi.fn() }));

it("charge un document, présente le journal d’erreur et permet de compiler à nouveau", async () => {
  vi.mocked(compileLatex).mockImplementationOnce(async (_source, _signal, onCompile) => {
    onCompile();
    return { pdf: null, log: "Erreur de syntaxe" };
  }).mockResolvedValueOnce({ pdf: new Blob(["pdf"]), log: "" });
  render(<LatexWorkspace />);
  const action = screen.getByRole("button", { name: "Compiler en PDF" });
  expect(action).toBeDisabled();
  const input = screen.getByLabelText("Importer un fichier .tex");
  fireEvent.change(input, { target: { files: [new File(["x"], "notes.txt")] } });
  expect(screen.getByRole("alert")).toHaveTextContent(".tex");
  const file = new File(["LaTeX"], "essai.tex");
  Object.defineProperty(file, "arrayBuffer", { value: async () => new TextEncoder().encode("LaTeX").buffer });
  fireEvent.change(input, { target: { files: [file] } });
  const editor = screen.getByRole("textbox", { name: "Code LaTeX" });
  await waitFor(() => expect(editor).toHaveValue("LaTeX"));
  fireEvent.click(action);
  expect(await screen.findByRole("alert")).toHaveTextContent("compilation a échoué");
  expect(screen.getByText("Erreur de syntaxe")).toBeInTheDocument();
  fireEvent.change(editor, { target: { value: "Autre document" } });
  fireEvent.click(action);
  expect(await screen.findByRole("link", { name: "Télécharger le PDF" })).toHaveAttribute("download", "essai.pdf");
});
