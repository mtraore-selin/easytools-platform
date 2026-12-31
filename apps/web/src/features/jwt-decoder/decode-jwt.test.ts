import { expect, it } from "vitest";
import { decodeJwt, maxJwtLength } from "./decode-jwt";

const encode = (text: string) => Buffer.from(text, "utf8").toString("base64url");
const header = encode('{"alg":"none"}');

it("lit un jeton Bearer UTF-8 et conserve les entiers de grande taille", () => {
  const payload = '{"nom":"Élodie","identifiant":9007199254740993}';
  expect(decodeJwt(`  Bearer ${header}.${encode(payload)}.  `)).toEqual({
    header: '{\n  "alg": "none"\n}',
    payload,
  });
});

it("refuse les formats illisibles, les valeurs JSON non objets et les entrées trop grandes", () => {
  expect(() => decodeJwt("opaque")).toThrow("trois segments");
  expect(() => decodeJwt("AA.AA.AA.AA.AA")).toThrow("JWE");
  expect(() => decodeJwt(`${header}.${encode("[]")}.`)).toThrow("objet JSON");
  expect(() => decodeJwt("a".repeat(maxJwtLength + 1))).toThrow("128 Ko");
});
