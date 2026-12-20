import { describe, expect, it } from "vitest";

import { getPasswordError } from "./password";

describe("getPasswordError", () => {
  it("compte les octets UTF-8 et conserve les espaces et accents du mot de passe", () => {
    expect(getPasswordError(" Révision 2026 ")).toBeUndefined();
    expect(getPasswordError(`${"é".repeat(63)}a`)).toBeUndefined();
    expect(getPasswordError("é".repeat(64))).toMatch(/127 octets/);
  });

  it("refuse les valeurs vides et les caractères de contrôle", () => {
    expect(getPasswordError("   ")).toMatch(/Saisissez/);
    expect(getPasswordError("test\u0000suite")).toMatch(/caractère de contrôle/);
  });
});
