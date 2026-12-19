import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { expect, it, vi } from "vitest";

import { RotatePdfWorkspace } from "./RotatePdfWorkspace";

const source = new File(["%PDF-"], "scan.pdf", { type: "application/pdf" });

it("combine les réglages par page et pour tout le document", async () => {
  const user = userEvent.setup();
  const inspect = vi.fn().mockResolvedValue(3);
  const rotate = vi.fn().mockResolvedValue(new ArrayBuffer(16));
  const { container } = render(<RotatePdfWorkspace inspect={inspect} rotate={rotate} />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  const rows = within(await screen.findByRole("list", { name: "Rotation des pages" })).getAllByRole("listitem");
  await user.click(screen.getByRole("button", { name: "Tourner toutes les pages à droite" }));
  await user.click(within(rows[0]).getByRole("button", { name: "Tourner la page 1 à gauche" }));
  await user.click(within(rows[1]).getByRole("button", { name: "Tourner la page 2 à droite" }));
  expect(rows[0]).toHaveTextContent("Rotation inchangée");
  expect(rows[1]).toHaveTextContent("180°");
  expect(rows[2]).toHaveTextContent("90° à droite");
  await user.click(screen.getByRole("button", { name: "Préparer le PDF" }));
  expect(rotate).toHaveBeenCalledWith(source, [0, 180, 90], expect.any(AbortSignal));
  expect(await screen.findByRole("link", { name: "Télécharger le PDF pivoté" }))
    .toHaveAttribute("download", "scan-pages-pivotees.pdf");
  expect((await axe(container)).violations).toEqual([]);
});

it("accepte une page et retire le téléchargement après réinitialisation", async () => {
  const user = userEvent.setup();
  const rotate = vi.fn().mockResolvedValue(new ArrayBuffer(16));
  render(<RotatePdfWorkspace inspect={vi.fn().mockResolvedValue(1)} rotate={rotate} />);
  await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
  await user.click(await screen.findByRole("button", { name: "Tourner la page 1 à gauche" }));
  await user.click(screen.getByRole("button", { name: "Préparer le PDF" }));
  expect(rotate).toHaveBeenCalledWith(source, [270], expect.any(AbortSignal));
  await screen.findByRole("link", { name: "Télécharger le PDF pivoté" });
  await user.click(screen.getByRole("button", { name: "Rétablir les rotations d’origine" }));
  expect(screen.queryByRole("link", { name: "Télécharger le PDF pivoté" })).toBeNull();
  expect(screen.getByRole("button", { name: "Préparer le PDF" })).toBeDisabled();
});
