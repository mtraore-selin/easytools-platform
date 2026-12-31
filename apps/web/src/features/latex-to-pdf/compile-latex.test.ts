import { expect, it, vi } from "vitest";
import { compileLatex } from "./compile-latex";

const engine = vi.hoisted(() => ({
  initialize: vi.fn(), terminate: vi.fn(), compile: vi.fn(),
}));
vi.mock("texlyre-busytex", () => ({
  BusyTexRunner: class {
    initialize = engine.initialize;
    terminate = engine.terminate;
  },
  PdfLatex: class {
    compile = engine.compile;
  },
}));

it("récupère le PDF et libère le moteur, même après une annulation", async () => {
  engine.initialize.mockResolvedValue(undefined);
  engine.compile.mockResolvedValueOnce({ success: true, pdf: new Uint8Array([37, 80, 68, 70]), log: "Terminé" });
  const ready = vi.fn();
  const result = await compileLatex("LaTeX", new AbortController().signal, ready);
  expect(ready).toHaveBeenCalledOnce();
  expect(result.pdf?.type).toBe("application/pdf");
  expect(engine.compile).toHaveBeenCalledWith({ input: "LaTeX", shellEscape: false, rerun: true });
  const controller = new AbortController();
  engine.compile.mockImplementationOnce(() => new Promise(() => {}));
  const job = compileLatex("LaTeX", controller.signal, () => controller.abort());
  await expect(job).rejects.toHaveProperty("name", "AbortError");
  expect(engine.terminate).toHaveBeenCalledTimes(2);
});
