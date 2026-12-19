import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CompressPdfWorkspace } from "./CompressPdfWorkspace";

const source = new File([new Uint8Array(38 * 1024)], "source.pdf", { type: "application/pdf" });

async function selectAndStart(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(screen.getByLabelText(/choisir un fichier pdf/i), source);
  await user.click(screen.getByRole("button", { name: /compresser le pdf/i }));
}

describe("CompressPdfWorkspace", () => {
  afterEach(() => vi.restoreAllMocks());

  it("affiche les deux tailles et propose le fichier plus petit au téléchargement", async () => {
    const user = userEvent.setup();
    const compress = vi.fn().mockResolvedValue(new ArrayBuffer(19 * 1024));
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:example");
    const revokeUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const { container, unmount } = render(<CompressPdfWorkspace compress={compress} />);
    await selectAndStart(user);
    const result = await screen.findByRole("link", { name: /télécharger le pdf compressé/i });
    expect(result).toHaveAttribute("download", "source-compresse.pdf");
    expect(screen.getByText(/avant.*38 Ko/i)).toBeVisible();
    expect(screen.getByText(/après.*19 Ko/i)).toBeVisible();
    expect(screen.getByText(/50 % de réduction/i)).toBeVisible();
    expect(createUrl).toHaveBeenCalledOnce();
    expect((await axe(container)).violations).toEqual([]);
    unmount();
    expect(revokeUrl).toHaveBeenCalledWith("blob:example");
  });

  it("annonce l’absence de gain et conserve le fichier d’origine", async () => {
    const user = userEvent.setup();
    render(<CompressPdfWorkspace compress={vi.fn().mockResolvedValue(null)} />);
    await selectAndStart(user);
    expect(await screen.findByText(/aucun gain de taille/i)).toBeVisible();
    expect(screen.queryByRole("link", { name: /télécharger le pdf compressé/i })).toBeNull();
  });

  it("annule une compression en cours", async () => {
    const user = userEvent.setup();
    const compress = vi.fn((_file: File, signal: AbortSignal) =>
      new Promise<never>((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      }),
    );
    render(<CompressPdfWorkspace compress={compress} />);
    await selectAndStart(user);
    await user.click(screen.getByRole("button", { name: /annuler/i }));
    expect(await screen.findByText(/compression annulée/i)).toBeVisible();
    expect(compress.mock.calls[0][1].aborted).toBe(true);
  });

  it("affiche une erreur du moteur", async () => {
    const user = userEvent.setup();
    render(<CompressPdfWorkspace compress={vi.fn().mockRejectedValue(new Error("PDF illisible."))} />);
    await selectAndStart(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF illisible.");
  });
});
