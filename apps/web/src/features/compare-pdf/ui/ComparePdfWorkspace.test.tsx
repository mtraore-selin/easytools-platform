import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { comparePdfPage, scanPdfDifferences } from "../infrastructure/compare-pdf-pages";
import { ComparePdfWorkspace } from "./ComparePdfWorkspace";

vi.mock("../../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
vi.mock("../infrastructure/compare-pdf-pages", () => ({
  comparePdfPage: vi.fn(), scanPdfDifferences: vi.fn(),
}));

const original = new File(["%PDF-"], "original.pdf", { type: "application/pdf" });
const revised = new File(["%PDF-"], "revu.pdf", { type: "application/pdf" });
const preview = { pageCount: 2, render: vi.fn(), close: vi.fn() };
const open = vi.mocked(openPdfPreview);
const scan = vi.mocked(scanPdfDifferences);
const comparePage = vi.mocked(comparePdfPage);

async function selectFiles(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(screen.getByLabelText("PDF original"), original);
  await user.upload(screen.getByLabelText("PDF révisé"), revised);
}

describe("ComparePdfWorkspace", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    open.mockResolvedValue(preview);
    scan.mockImplementation(async (_comparison, _signal, onPage) => {
      onPage(1, 2);
      return ["same", "changed"];
    });
    comparePage.mockImplementation(async (_comparison, page) => page === 1 ? "same" : "changed");
  });

  it("ouvre la première différence et réinitialise les résultats au remplacement d’un fichier", async () => {
    const user = userEvent.setup();
    render(<ComparePdfWorkspace />);
    const button = screen.getByRole("button", { name: "Comparer les PDF" });
    expect(button).toBeDisabled();
    await selectFiles(user);
    await user.click(button);
    expect(await screen.findByText("1 page avec des différences visibles.")).toBeVisible();
    expect(open).toHaveBeenNthCalledWith(1, original, expect.any(AbortSignal), "compare");
    expect(open).toHaveBeenNthCalledWith(2, revised, expect.any(AbortSignal), "compare");
    const pages = screen.getByRole("combobox", { name: "Page à afficher" });
    expect(pages).toHaveValue("2");
    await user.click(await screen.findByRole("checkbox", { name: /surligner les différences/i }));
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    await user.selectOptions(pages, "1");
    expect(await screen.findByRole("img", { name: "Aperçu de la page originale" })).toBeVisible();
    const signal = open.mock.calls[0][1];
    fireEvent.change(screen.getByLabelText("PDF révisé"), { target: { files: [original] } });
    expect(signal.aborted).toBe(true);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("signale le PDF invalide et permet une nouvelle tentative", async () => {
    const user = userEvent.setup();
    open.mockResolvedValueOnce(preview).mockRejectedValueOnce(new Error("PDF illisible."));
    render(<ComparePdfWorkspace />);
    await selectFiles(user);
    const button = screen.getByRole("button", { name: "Comparer les PDF" });
    await user.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF révisé · PDF illisible.");
    expect(open.mock.calls[0][1].aborted).toBe(true);
    expect(scan).not.toHaveBeenCalled();
    await user.click(button);
    expect(await screen.findByText("1 page avec des différences visibles.")).toBeVisible();
  });

  it("annule une comparaison en cours", async () => {
    const user = userEvent.setup();
    scan.mockImplementationOnce((_comparison, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }));
    render(<ComparePdfWorkspace />);
    await selectFiles(user);
    const button = screen.getByRole("button", { name: "Comparer les PDF" });
    await user.click(button);
    await waitFor(() => expect(scan).toHaveBeenCalledOnce());
    await user.click(screen.getByRole("button", { name: "Annuler" }));
    expect(await screen.findByText("Comparaison annulée.")).toBeVisible();
    expect(button).toBeEnabled();
  });
});
