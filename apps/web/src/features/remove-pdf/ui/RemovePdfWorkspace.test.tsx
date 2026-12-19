import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { describe, expect, it, vi } from "vitest";

import { RemovePdfWorkspace } from "./RemovePdfWorkspace";

const source = new File(["%PDF-"], "source.pdf", { type: "application/pdf" });

describe("RemovePdfWorkspace", () => {
  it("extrait une sélection combinée avec des libellés dédiés", async () => {
    const user = userEvent.setup();
    const inspect = vi.fn().mockResolvedValue(15);
    const extract = vi.fn().mockResolvedValue(new ArrayBuffer(16));
    render(<RemovePdfWorkspace mode="extract" inspect={inspect} extract={extract} />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await user.type(await screen.findByRole("textbox", { name: "Pages à extraire" }), "15, 2, 7-11, 9");
    expect(screen.getByText(/7 pages sur 15 seront extraites/i)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Extraire les pages" }));
    expect(extract).toHaveBeenCalledWith(source, [2, 7, 8, 9, 10, 11, 15], expect.any(AbortSignal));
    expect(await screen.findByRole("link", { name: "Télécharger les pages extraites" }))
      .toHaveAttribute("download", "source-pages-extraites.pdf");
  });

  it("affiche les pages retirées et génère un téléchargement", async () => {
    const user = userEvent.setup();
    const inspect = vi.fn().mockResolvedValue(8);
    const remove = vi.fn().mockResolvedValue(new ArrayBuffer(16));
    const { container } = render(<RemovePdfWorkspace inspect={inspect} remove={remove} />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await user.type(await screen.findByRole("textbox", { name: "Pages à supprimer" }), "2, 5-7");
    expect(screen.getByText(/4 pages sur 8 seront supprimées/i)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Supprimer les pages" }));
    expect(remove).toHaveBeenCalledWith(source, [2, 5, 6, 7], expect.any(AbortSignal));
    expect(await screen.findByRole("link", { name: "Télécharger le PDF modifié" }))
      .toHaveAttribute("download", "source-pages-supprimees.pdf");
    expect((await axe(container)).violations).toEqual([]);
  });

  it("refuse la suppression de toutes les pages et les pages hors limites", async () => {
    const user = userEvent.setup();
    const remove = vi.fn();
    render(<RemovePdfWorkspace inspect={vi.fn().mockResolvedValue(4)} remove={remove} />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    const input = await screen.findByRole("textbox", { name: "Pages à supprimer" });
    const button = screen.getByRole("button", { name: "Supprimer les pages" });
    await user.type(input, "1-4");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(button).toBeDisabled();
    await user.clear(input);
    await user.type(input, "5");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(button).toBeDisabled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("annule une vérification en cours", async () => {
    const user = userEvent.setup();
    const inspect = vi.fn((_file: File, signal: AbortSignal) =>
      new Promise<never>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      }),
    );
    render(<RemovePdfWorkspace inspect={inspect} />);
    await user.upload(screen.getByLabelText("Choisir un fichier PDF"), source);
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    expect(await screen.findByText("Opération annulée.")).toBeVisible();
    expect(inspect.mock.calls[0][1].aborted).toBe(true);
  });
});
