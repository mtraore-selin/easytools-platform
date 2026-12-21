import { expect, it } from "vitest";

import { readWebpDimensions } from "./webp-dimensions";

function header(chunk: string, payload: number[]) {
  const bytes = new Uint8Array(20 + payload.length + (payload.length % 2));
  const view = new DataView(bytes.buffer);
  bytes.set([..."RIFF"].map((character) => character.charCodeAt(0)));
  view.setUint32(4, bytes.length - 8, true);
  bytes.set([...`WEBP${chunk}`].map((character) => character.charCodeAt(0)), 8);
  view.setUint32(16, payload.length, true);
  bytes.set(payload, 20);
  return bytes;
}

it.each([
  ["VP8 ", [0, 0, 0, 0x9d, 1, 0x2a, 120, 0, 60, 0]],
  ["VP8L", [0x2f, 119, 192, 14, 16]],
  ["VP8X", [0x10, 0, 0, 0, 119, 0, 0, 59, 0, 0]],
] as const)("lit les dimensions d’un en-tête %s", (chunk, payload) => {
  const bytes = header(chunk, [...payload]);
  expect(readWebpDimensions(bytes, bytes.length)).toEqual({ width: 120, height: 60 });
});

it("refuse les WebP animés", () => {
  const bytes = header("VP8X", [2, 0, 0, 0, 119, 0, 0, 59, 0, 0]);
  expect(() => readWebpDimensions(bytes, bytes.length)).toThrow("WebP animés");
});

it("refuse un conteneur WebP tronqué", () => {
  const bytes = header("VP8L", [0x2f, 119, 192, 14, 16]);
  expect(() => readWebpDimensions(bytes, bytes.length - 1)).toThrow("Impossible de lire ce WebP");
});
