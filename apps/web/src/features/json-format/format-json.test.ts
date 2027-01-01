import { expect, it } from "vitest";
import { maxJsonBytes, processJson } from "./format-json";

it("indente en préservant les littéraux numériques, les clés répétées et les chaînes", () => {
  const input = String.raw`{"2":1e+21,"1":9007199254740993,"2":["a b, \"c\"",{},[]]}`;
  expect(processJson(input, "format")).toBe(String.raw`{
  "2": 1e+21,
  "1": 9007199254740993,
  "2": [
    "a b, \"c\"",
    {},
    []
  ]
}`);
  expect(processJson("  " + input + "\r\n", "minify")).toBe(input);
  expect(processJson(" true ", "validate")).toBe(" true ");
});

it("rejette la syntaxe invalide et limite le volume de traitement", () => {
  expect(() => processJson('', "validate")).toThrow("JSON invalide");
  expect(() => processJson('{\n"a": 1,\n}', "validate")).toThrow("ligne 3");
  expect(() => processJson(" ".repeat(maxJsonBytes + 1), "minify")).toThrow("512 Ko");
  const deep = "[".repeat(102) + "0" + "]".repeat(102);
  expect(() => processJson(deep, "format")).toThrow("trop volumineux");
  expect(processJson(deep, "minify")).toBe(deep);
});
