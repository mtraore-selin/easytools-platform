import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { sampleEpub } from "../../../tests/fixtures/epub";
import { EpubToPdfWorkspace } from "./EpubToPdfWorkspace";

afterEach(() => vi.restoreAllMocks());

it("prépare l’aperçu, imprime le livre et permet de remplacer un EPUB illisible", async () => {
  const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
  const user = userEvent.setup();
  render(<EpubToPdfWorkspace />);
  const file = new File([new Uint8Array(sampleEpub())], "balade.epub");
  const invalid = new File(["invalide"], "erreur.epub");
  fireEvent.drop(screen.getByText("Déposez un EPUB ici").parentElement!, { dataTransfer: { files: [file, invalid] } });
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez un seul fichier EPUB");

  await user.upload(screen.getByLabelText("Choisir un fichier EPUB"), invalid);
  expect(await screen.findByText("Impossible de lire cet EPUB. Vérifiez que le fichier est valide.")).toBeVisible();
  await user.upload(screen.getByLabelText("Changer d’EPUB"), file);
  expect(await screen.findByRole("article", { name: "Une balade à Lyon" })).toHaveTextContent("Le départ");
  await user.click(screen.getByRole("button", { name: "Enregistrer en PDF" }));
  expect(print).toHaveBeenCalledOnce();

  await user.upload(screen.getByLabelText("Changer d’EPUB"), invalid);
  expect(screen.queryByRole("article")).not.toBeInTheDocument();
});
