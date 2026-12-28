import { expect, it, vi } from "vitest";
import { strToU8, zipSync } from "fflate";
import { samplePowerPoint } from "../../../tests/fixtures/powerpoint";
import { fitPowerPointPreview, mountPowerPoint, powerpointFrameHtml, setPowerPointSlide } from "./printable-powerpoint";
import { invalidPowerPoint, powerpointReadError, readPrintablePowerPoint } from "./read-printable-powerpoint";

it("rend les diapositives visibles en conservant leur taille, leur ordre et leur arrière-plan", async () => {
  const onProgress = vi.fn();
  const deck = readPrintablePowerPoint((await samplePowerPoint()).buffer, onProgress);
  expect([deck.width, deck.height]).toEqual([1280, 720]);
  expect(deck.slides.map(({ number }) => number)).toEqual([1, 3]);
  expect(onProgress.mock.calls).toEqual([[1, 2], [2, 2]]);
  const frame = new DOMParser().parseFromString(powerpointFrameHtml, "text/html");
  mountPowerPoint(frame, deck, "révision.pptx");

  expect(frame.title).toBe("révision");
  expect(frame.getElementById("powerpoint-page")?.textContent).toContain("size: 1280px 720px");
  const slides = frame.querySelectorAll(".slide");
  expect(slides).toHaveLength(2);
  expect(slides[0].textContent).toContain("Présentation de révision");
  expect(slides[0].innerHTML).toContain("#173150");
  expect(slides[0].querySelector("a[href]")).toBeNull();
  expect(slides[1].textContent).toContain("Dernière diapositive");
  setPowerPointSlide(frame, 1);
  expect(slides[1].getAttribute("data-active")).toBe("true");
  expect(slides[0].getAttribute("data-active")).toBe("false");
  fitPowerPointPreview({ clientWidth: 640, clientHeight: 420, contentDocument: frame } as HTMLIFrameElement, 1280, 720);
  expect(frame.getElementById("powerpoint-content")?.style.getPropertyValue("--preview-zoom")).toBe("0.5");
});

it("refuse une archive différente d’une présentation PowerPoint", () => {
  const fake = zipSync({ "[Content_Types].xml": strToU8("<Types/>") });
  expect(() => readPrintablePowerPoint(new Uint8Array(fake).buffer, vi.fn())).toThrow(invalidPowerPoint);
  try {
    readPrintablePowerPoint(new ArrayBuffer(4), vi.fn());
  } catch (reason) {
    expect(powerpointReadError(reason)).toBe(invalidPowerPoint);
  }
});
