import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { expect, it, vi } from "vitest";

import { ReorderPdfWorkspace } from "./ReorderPdfWorkspace";

const source = new File(["%PDF-"], "rapport.pdf", { type: "application/pdf" });

it("déplace, annonce et exporte les pages dans l’ordre affiché", async () => {
  const user = userEvent.setup();
  const reorder = vi.fn().mockResolvedValue(new ArrayBuffer(16));
  const { container } = render(<ReorderPdfWorkspace inspect={vi.fn().mockResolvedValue(4)} reorder={reorder} />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  const list = await screen.findByRole("list", { name: "Ordre des pages" });
  await user.click(within(list).getByRole("button", { name: "Monter la page 3" }));
  expect(screen.getByText("Page 3 déplacée en position 2.")).toBeVisible();
  await user.click(within(list).getByRole("button", { name: "Déplacer la page 4" }));
  const destination = screen.getByRole("spinbutton", { name: "Nouvelle position de la page 4" });
  expect(destination).toHaveFocus();
  await user.clear(destination);
  await user.type(destination, "1{Enter}");
  expect(within(list).getAllByRole("listitem").map((row) => row.getAttribute("data-page")))
    .toEqual(["4", "1", "3", "2"]);
  await user.click(screen.getByRole("button", { name: "Préparer le PDF" }));
  expect(reorder).toHaveBeenCalledWith(source, [4, 1, 3, 2], expect.any(AbortSignal));
  expect(await screen.findByRole("link", { name: "Télécharger le PDF réorganisé" }))
    .toHaveAttribute("download", "rapport-pages-reorganisees.pdf");
  expect((await axe(container)).violations).toEqual([]);
});

it("réinitialise l’ordre et retire le téléchargement devenu obsolète", async () => {
  const user = userEvent.setup();
  render(<ReorderPdfWorkspace inspect={vi.fn().mockResolvedValue(3)} reorder={vi.fn().mockResolvedValue(new ArrayBuffer(16))} />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  const list = await screen.findByRole("list", { name: "Ordre des pages" });
  await user.click(within(list).getByRole("button", { name: "Descendre la page 1" }));
  await user.click(screen.getByRole("button", { name: "Préparer le PDF" }));
  await screen.findByRole("link", { name: "Télécharger le PDF réorganisé" });
  await user.click(screen.getByRole("button", { name: "Rétablir l’ordre d’origine" }));
  expect(screen.getByRole("heading", { name: "Ordre des pages" })).toHaveFocus();
  expect(within(list).getAllByRole("listitem").map((row) => row.getAttribute("data-page")))
    .toEqual(["1", "2", "3"]);
  expect(screen.queryByRole("link", { name: "Télécharger le PDF réorganisé" })).toBeNull();
  expect(screen.getByRole("button", { name: "Préparer le PDF" })).toBeDisabled();
});
