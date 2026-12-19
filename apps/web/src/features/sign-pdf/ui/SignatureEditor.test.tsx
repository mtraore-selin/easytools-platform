import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignatureEditor } from "./SignatureEditor";

function mockCanvas(blob: Blob | null = new Blob(["png"], { type: "image/png" })) {
  const context = {
    fillText: vi.fn(),
    getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => {
      const data = new Uint8ClampedArray(width * height * 4);
      data[(10 * width + 8) * 4 + 3] = 255;
      data[(15 * width + 20) * 4 + 3] = 255;
      return { data };
    }),
    drawImage: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as unknown as CanvasRenderingContext2D);
  const toBlob = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
    callback(blob);
  });
  return { blob, context, toBlob };
}

describe("SignatureEditor", () => {
  afterEach(() => vi.restoreAllMocks());

  it("désactive la validation jusqu’à la saisie d’un nom et produit un PNG recadré", async () => {
    const user = userEvent.setup();
    const { blob, context, toBlob } = mockCanvas();
    const onApply = vi.fn();
    render(<SignatureEditor onApply={onApply} disabled={false} />);
    const apply = screen.getByRole("button", { name: "Utiliser cette signature" });
    expect(apply).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Saisir au clavier" }));
    const name = screen.getByRole("textbox", { name: "Nom à afficher" });
    expect(name).toHaveFocus();
    await user.keyboard("  ");
    expect(apply).toBeDisabled();
    await user.keyboard("Camille");
    expect(name).toHaveValue("  Camille");
    await user.click(apply);

    await waitFor(() => expect(onApply).toHaveBeenCalledWith({ blob, width: 21, height: 14 }));
    expect(context.fillText).toHaveBeenCalledWith("Camille", 16, 70, 868);
    expect(context.drawImage).toHaveBeenCalledWith(expect.any(HTMLCanvasElement), -4, -6);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/png");
  });

  it("dessine un trait au pointeur puis permet de l’effacer", async () => {
    const user = userEvent.setup();
    const { context } = mockCanvas();
    const onApply = vi.fn();
    render(<SignatureEditor onApply={onApply} disabled={false} />);
    const pad = screen.getByRole<HTMLCanvasElement>("img", { name: "Zone de dessin de la signature" });
    const capture = vi.fn();
    Object.defineProperty(pad, "setPointerCapture", { value: capture });
    vi.spyOn(pad, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 320, 90));

    fireEvent.pointerDown(pad, { pointerId: 7, button: 0, clientX: 20, clientY: 30 });
    fireEvent.pointerMove(pad, { pointerId: 7, clientX: 40, clientY: 50 });
    fireEvent.lostPointerCapture(pad, { pointerId: 7 });
    expect(capture).toHaveBeenCalledWith(7);
    expect(context.arc).toHaveBeenCalledWith(20, 20, 2, 0, Math.PI * 2);
    expect(context.moveTo).toHaveBeenCalledWith(20, 20);
    expect(context.lineTo).toHaveBeenCalledWith(60, 60);
    expect(context.stroke).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Utiliser cette signature" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Effacer le dessin" }));
    expect(context.clearRect).toHaveBeenCalledWith(0, 0, 640, 180);
    expect(screen.getByRole("button", { name: "Utiliser cette signature" })).toBeDisabled();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("affiche une erreur et laisse réessayer lorsque le PNG ne peut pas être produit", async () => {
    const user = userEvent.setup();
    mockCanvas(null);
    const onApply = vi.fn();
    render(<SignatureEditor onApply={onApply} disabled={false} />);
    await user.click(screen.getByRole("button", { name: "Saisir au clavier" }));
    await user.type(screen.getByRole("textbox", { name: "Nom à afficher" }), "Camille");
    const apply = screen.getByRole("button", { name: "Utiliser cette signature" });
    await user.click(apply);
    expect(await screen.findByRole("alert")).toHaveTextContent("Impossible de créer l’image de la signature.");
    expect(onApply).not.toHaveBeenCalled();
    expect(apply).toBeEnabled();
  });
});
