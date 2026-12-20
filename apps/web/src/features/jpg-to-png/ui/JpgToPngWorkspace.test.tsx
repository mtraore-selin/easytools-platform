import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { convertJpgToPng } from "../infrastructure/convert-jpg-to-png";
import { JpgToPngWorkspace } from "./JpgToPngWorkspace";

vi.mock("../infrastructure/convert-jpg-to-png", () => ({ convertJpgToPng: vi.fn() }));

const convert = vi.mocked(convertJpgToPng);
const file = new File(["jpeg"], "photo.JPEG", { type: "image/jpeg" });

describe("JpgToPngWorkspace", () => {
  beforeEach(() => vi.resetAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it("affiche le PNG et libère son URL lorsqu’une autre image est choisie", async () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    convert.mockResolvedValueOnce({ blob: new Blob([], { type: "image/png" }), width: 320, height: 240 })
      .mockRejectedValueOnce(new Error("JPEG illisible."));
    render(<JpgToPngWorkspace />);
    const user = userEvent.setup();
    await user.upload(screen.getByLabelText("Choisir un fichier JPG"), file);
    expect(await screen.findByRole("link", { name: "Télécharger le PNG" })).toHaveAttribute("download", "photo.png");
    expect(screen.getByText("320 × 240 px")).toBeVisible();
    await user.upload(screen.getByLabelText("Changer d’image"), file);
    expect(await screen.findByRole("alert")).toHaveTextContent("JPEG illisible.");
    expect(revoke).toHaveBeenCalledWith("blob:easytools-test");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("refuse plusieurs images déposées en même temps", () => {
    render(<JpgToPngWorkspace />);
    fireEvent.drop(screen.getByText("Déposez un JPG ici").parentElement!, { dataTransfer: { files: [file, file] } });
    expect(screen.getByRole("alert")).toHaveTextContent("Choisissez une seule image à la fois.");
    expect(convert).not.toHaveBeenCalled();
  });
});
