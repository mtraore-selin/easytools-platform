import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { PowerPointToPdfWorkspace } from "./PowerPointToPdfWorkspace";
import { preparePowerPoint } from "./prepare-powerpoint";

vi.mock("./prepare-powerpoint", () => ({ preparePowerPoint: vi.fn() }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const source = new File(["pptx"], "notes.pptx", { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
function start() {
  render(<PowerPointToPdfWorkspace />);
  const frame = screen.getByTitle("Aperçu de la présentation PowerPoint") as HTMLIFrameElement;
  frame.contentDocument!.body.innerHTML = '<style id="powerpoint-page"></style><style id="powerpoint-renderer"></style><main id="powerpoint-content"></main>';
  fireEvent.load(frame);
  return frame;
}

it("permet de parcourir les diapositives et d’imprimer la présentation", async () => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.mocked(preparePowerPoint).mockImplementation(async (_file, _signal, progress) => {
    progress(2, 2);
    return {
      width: 960, height: 540, css: "", incomplete: true,
      slides: [
        { number: 1, html: '<div class="slide">Première page</div>' },
        { number: 2, html: '<div class="slide">Deuxième page</div>' },
      ],
    };
  });
  const user = userEvent.setup();
  const frame = start();
  const print = vi.spyOn(frame.contentWindow!, "print").mockImplementation(() => undefined);
  await user.upload(screen.getByLabelText("Choisir un fichier PPTX"), source);
  expect(await screen.findByText("2 diapositives à imprimer.")).toBeVisible();
  expect(screen.getByText(/rendus partiellement/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Diapositive suivante" }));
  expect(frame.contentDocument!.querySelector('[data-active="true"]')).toHaveTextContent("Deuxième page");
  await user.click(screen.getByRole("button", { name: "Enregistrer en PDF" }));
  expect(print).toHaveBeenCalledOnce();
});

it("permet d’annuler le rendu puis de charger un autre fichier", async () => {
  vi.mocked(preparePowerPoint).mockImplementationOnce((_file, signal) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })))
    .mockRejectedValueOnce(new Error("Présentation illisible"));
  const user = userEvent.setup();
  start();
  const dropZone = screen.getByText("Déposez un PPTX ici").parentElement!;
  fireEvent.dragOver(dropZone);
  fireEvent.drop(dropZone, { dataTransfer: { files: [source, source] } });
  expect(screen.getByRole("alert")).toHaveTextContent("une seule présentation");
  fireEvent.drop(dropZone, { dataTransfer: { files: [source] } });
  await waitFor(() => expect(preparePowerPoint).toHaveBeenCalledOnce());
  await user.click(screen.getByRole("button", { name: "Annuler" }));
  expect(await screen.findByText("Préparation annulée.")).toBeVisible();
  await user.upload(screen.getByLabelText("Changer de présentation"), source);
  expect(await screen.findByRole("alert")).toHaveTextContent("Présentation illisible");
});
