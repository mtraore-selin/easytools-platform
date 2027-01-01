// @vitest-environment node
import { expect, it } from "vitest";
import { decryptData, encryptData, generateEncryptionKey, maxDataBytes } from "./encrypted-data";

const encode = (text: string) => new TextEncoder().encode(text);
const read = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());
const phrase = "Le train traverse la vallée";

it("chiffre un texte UTF-8 avec une phrase et le restitue avec le même secret", async () => {
  const text = "  Notes privées 🔐\n";
  const encrypted = await read(await encryptData(encode(text), null, phrase, "phrase"));
  const result = await decryptData(encrypted, phrase);
  expect(result).toMatchObject({ text, name: "texte.txt" });
  expect(await result.blob.text()).toBe(text);
  await expect(decryptData(encrypted, "Une autre phrase secrète")).rejects.toThrow("Déchiffrement impossible");
});

it("retrouve le nom et les octets d’un fichier avec une clé générée", async () => {
  const key = generateEncryptionKey();
  expect(key).toMatch(/^[a-f0-9]{64}$/);
  const bytes = Uint8Array.of(0, 1, 200, 255);
  const encrypted = await read(await encryptData(bytes, "réservé.json", key, "key"));
  const another = await read(await encryptData(bytes, "réservé.json", key, "key"));
  expect(another).not.toEqual(encrypted);
  const result = await decryptData(encrypted, key);
  expect(result.name).toBe("réservé.json");
  expect(await read(result.blob)).toEqual(bytes);
  encrypted[encrypted.length - 1] ^= 1;
  await expect(decryptData(encrypted, key)).rejects.toThrow("Déchiffrement impossible");
});

it("rejette les paramètres et fichiers hors du format", async () => {
  const key = generateEncryptionKey();
  const data = encode("essai");
  await expect(encryptData(data, null, "court", "phrase")).rejects.toThrow("12 caractères");
  await expect(encryptData(data, null, "incorrecte", "key")).rejects.toThrow("64 caractères");
  await expect(encryptData(new Uint8Array(maxDataBytes + 1), null, key, "key")).rejects.toThrow("10 Mo");
  await expect(encryptData(data, "x".repeat(1025), key, "key")).rejects.toThrow("nom du fichier");
  await expect(decryptData(data, key)).rejects.toThrow("taille");
  const encrypted = await read(await encryptData(data, null, key, "key"));
  encrypted[0] = 0;
  await expect(decryptData(encrypted, key)).rejects.toThrow(".easycrypt");
});
