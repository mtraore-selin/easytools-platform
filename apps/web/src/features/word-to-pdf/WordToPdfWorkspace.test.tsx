import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { WordToPdfWorkspace } from "./WordToPdfWorkspace";
import { renderPrintableWord } from "./printable-word";

vi.mock("./printable-word", async (importOriginal) => ({
  ...await importOriginal<typeof import("./printable-word")>(),
  renderPrintableWord: vi.fn(),
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("imprime l’aperçu puis masque le résultat si le fichier de remplacement est illisible", async () => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.mocked(renderPrintableWord).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("Document illisible."));
  const user = userEvent.setup();
  render(<WordToPdfWorkspace />);
  const preview = screen.getByTitle<HTMLIFrameElement>("Aperçu du document Word");
  preview.contentDocument!.body.append(Object.assign(preview.contentDocument!.createElement("div"), { id: "word-content" }));
  const print = vi.spyOn(preview.contentWindow!, "print").mockImplementation(() => undefined);
  const file = new File(["word"], "lecture.docx");
  fireEvent.drop(screen.getByText("Déposez un DOCX ici").parentElement!, { dataTransfer: { files: [file, file] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul DOCX");
  await user.upload(screen.getByLabelText("Choisir un fichier DOCX"), file);
  const action = await screen.findByRole("button", { name: "Enregistrer en PDF" });
  expect(preview).toBeVisible();
  await user.click(action);
  expect(print).toHaveBeenCalledOnce();
  await user.upload(screen.getByLabelText("Changer de document Word"), file);
  expect(await screen.findByRole("alert")).toHaveTextContent("Document illisible.");
  expect(preview).not.toBeVisible();
  expect(screen.queryByRole("button", { name: "Enregistrer en PDF" })).not.toBeInTheDocument();
});
