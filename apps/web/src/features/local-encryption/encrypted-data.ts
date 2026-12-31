import { localEncryptionTool } from "@easytools/tool-manifest";

export type SecretMode = "phrase" | "key";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const magic = encoder.encode("ETC1");
const saltStart = magic.length + 1;
const ivStart = saltStart + 16;
const headerSize = ivStart + 12;
const tagBytes = 16;
const maxNameBytes = 1024;
export const maxDataBytes = localEncryptionTool.limits.maxFileBytes;
export const maxEncryptedBytes = headerSize + tagBytes + 2 + maxNameBytes + maxDataBytes;

function getCrypto() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Ouvrez cet outil sur HTTPS ou sur localhost pour utiliser Web Crypto.");
  }
  return globalThis.crypto;
}

export function generateEncryptionKey() {
  return Array.from(getCrypto().getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0")).join("");
}

async function importSecret(secret: string, mode: SecretMode, salt: Uint8Array<ArrayBuffer>, usage: KeyUsage) {
  const subtle = getCrypto().subtle;
  if (mode === "key") {
    const hex = secret.trim();
    if (!/^[\da-f]{64}$/i.test(hex)) throw new Error("La clé doit contenir exactement 64 caractères hexadécimaux.");
    const bytes = Uint8Array.from(hex.match(/../g)!, (pair) => Number.parseInt(pair, 16));
    return subtle.importKey("raw", bytes, "AES-GCM", false, [usage]);
  }
  if (!secret.trim() || secret.length > 1024) throw new Error("Saisissez une phrase secrète de 1 à 1 024 caractères.");
  const material = await subtle.importKey("raw", encoder.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600_000 },
    material, { name: "AES-GCM", length: 256 }, false, [usage],
  );
}

function params(header: Uint8Array<ArrayBuffer>): AesGcmParams {
  return { name: "AES-GCM", iv: header.subarray(ivStart), additionalData: header, tagLength: 128 };
}

export async function encryptData(data: Uint8Array<ArrayBuffer>, fileName: string | null, secret: string, mode: SecretMode) {
  const crypto = getCrypto();
  if (data.length > maxDataBytes) throw new Error("Choisissez des données de 10 Mo maximum.");
  if (mode === "phrase" && secret.trim().length < 12) {
    throw new Error("Utilisez une phrase secrète d’au moins 12 caractères.");
  }

  // The encrypted payload starts with a two-byte filename length. Zero denotes pasted text.
  const name = encoder.encode(fileName ?? "");
  if (name.length > maxNameBytes) throw new Error("Le nom du fichier est trop long.");
  const payload = new Uint8Array(2 + name.length + data.length);
  new DataView(payload.buffer).setUint16(0, name.length);
  payload.set(name, 2);
  payload.set(data, 2 + name.length);

  const header = new Uint8Array(headerSize);
  header.set(magic);
  header[magic.length] = mode === "key" ? 1 : 0;
  crypto.getRandomValues(header.subarray(saltStart));
  const key = await importSecret(secret, mode, header.subarray(saltStart, ivStart), "encrypt");
  const ciphertext = await crypto.subtle.encrypt(params(header), key, payload);
  return new Blob([header, ciphertext], { type: "application/octet-stream" });
}

export async function decryptData(data: Uint8Array<ArrayBuffer>, secret: string) {
  const crypto = getCrypto();
  if (data.length < headerSize + tagBytes + 2 || data.length > maxEncryptedBytes) {
    throw new Error("La taille du fichier chiffré est invalide.");
  }
  const header = data.subarray(0, headerSize);
  const mode = header[magic.length];
  if (!magic.every((byte, index) => byte === header[index]) || (mode !== 0 && mode !== 1)) {
    throw new Error("Choisissez un fichier .easycrypt créé avec EasyDev.");
  }

  const key = await importSecret(secret, mode === 1 ? "key" : "phrase", header.subarray(saltStart, ivStart), "decrypt");
  let plaintext: Uint8Array<ArrayBuffer>;
  try {
    plaintext = new Uint8Array(await crypto.subtle.decrypt(params(header), key, data.subarray(headerSize)));
  } catch {
    throw new Error("Déchiffrement impossible. Vérifiez le secret et l’intégrité du fichier.");
  }

  const length = new DataView(plaintext.buffer).getUint16(0);
  if (length > maxNameBytes || length + 2 > plaintext.length || plaintext.length - length - 2 > maxDataBytes) {
    throw new Error("Le contenu du fichier chiffré est invalide.");
  }
  const dataStart = 2 + length;
  const bytes = plaintext.subarray(dataStart);
  if (!length) return { text: decoder.decode(bytes), blob: new Blob([bytes], { type: "text/plain;charset=utf-8" }), name: "texte.txt" };
  const name = decoder.decode(plaintext.subarray(2, dataStart)).replace(/[\\/\p{Cc}]/gu, "_").trim();
  return {
    blob: new Blob([bytes], { type: "application/octet-stream" }),
    name: !name || name === "." || name === ".." ? "fichier.bin" : name,
  };
}
