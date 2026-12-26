import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openPdfPreview } from "../../sign-pdf/infrastructure/pdf-preview";
import { createOcrClient } from "../../ocr-shared/ocr-client";
import { ocrPdf } from "./ocr-pdf";

vi.mock("../../sign-pdf/infrastructure/pdf-preview", () => ({ openPdfPreview: vi.fn() }));
vi.mock("../../ocr-shared/ocr-client", () => ({ createOcrClient: vi.fn() }));

const hasText = vi.fn();
const preview = { pageCount: 2, hasText, render: vi.fn(), close: vi.fn() };
const client = { recognize: vi.fn(), close: vi.fn() };

async function fixture() {
  const document = await PDFDocument.create();
  document.addPage([300, 400]);
  document.addPage([300, 400]).drawText("Texte original");
  return new File([new Uint8Array(await document.save())], "scan.pdf");
}

describe("ocrPdf", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(openPdfPreview).mockResolvedValue(preview);
    vi.mocked(createOcrClient).mockReturnValue(client);
    preview.render.mockResolvedValue({
      width: 300, height: 400, convertToPdfPoint: (x: number, y: number) => [x, 400 - y],
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it("ajoute une couche uniquement aux pages qui n’ont pas déjà de texte", async () => {
    hasText.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
      callback(new Blob([], { type: "image/png" }));
    });
    const layer = await PDFDocument.create();
    layer.addPage([300, 400]).drawText("Texte reconnu");
    client.recognize.mockResolvedValueOnce({ text: "Texte reconnu", layer: new Uint8Array(await layer.save()).buffer });
    const onPage = vi.fn();
    const result = await ocrPdf(await fixture(), "fra", new AbortController().signal, onPage);
    expect(result).toMatchObject({ blob: expect.any(Blob), recognized: 1, alreadySearchable: 1, total: 2 });
    expect(onPage.mock.calls).toEqual([[1, 2], [2, 2]]);
    expect(client.recognize).toHaveBeenCalledOnce();
    expect(client.close).toHaveBeenCalledOnce();
    expect(preview.close).toHaveBeenCalledOnce();
  });

  it("évite de charger le moteur lorsque le PDF est déjà recherchable", async () => {
    hasText.mockResolvedValue(true);
    await expect(ocrPdf(await fixture(), "fra", new AbortController().signal, vi.fn())).resolves.toEqual({
      blob: null, recognized: 0, alreadySearchable: 2, total: 2,
    });
    expect(createOcrClient).not.toHaveBeenCalled();
  });
});
