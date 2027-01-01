import { parseDocument, stringify } from "yaml";
import { cleanWordText, escapeXml } from "../word-shared/word-package";

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type XmlTree = { name: string; attributes: Record<string, string>; children: (string | XmlTree)[] };
type Syntax = "xml" | "json" | "yaml" | "txt" | "base64";

const xmlName = /^[\p{L}_][\p{L}\p{M}\p{N}_.-]*(?::[\p{L}_][\p{L}\p{M}\p{N}_.-]*)?$/u;
const xmlChars = (text: string) => escapeXml(cleanWordText(text));
const xmlAttribute = (text: string) => xmlChars(text).replace(/\r/g, "&#13;").replace(/\n/g, "&#10;").replace(/\t/g, "&#9;");

function parseXml(source: string) {
  if (/<!DOCTYPE/i.test(source)) throw new Error("Choisissez un document XML autonome, sans déclaration DOCTYPE.");
  const parsed = new DOMParser().parseFromString(source, "application/xml");
  if (parsed.getElementsByTagNameNS("*", "parsererror").length) throw new Error("Le document XML est mal formé.");
  return parsed;
}

function checkDepth(depth: number) {
  if (depth > 100) throw new Error("Le document contient plus de 100 niveaux imbriqués.");
}

function xmlTree(element: Element, depth = 0): XmlTree {
  checkDepth(depth);
  const children: XmlTree["children"] = [];
  for (const child of element.childNodes) {
    if (child instanceof Element) children.push(xmlTree(child, depth + 1));
    else if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) children.push(child.nodeValue ?? "");
  }
  return {
    name: element.tagName,
    attributes: Object.fromEntries([...element.attributes].map(({ name, value }) => [name, value])),
    children,
  };
}

function isObject(value: Json | undefined): value is Record<string, Json> {
  return value !== undefined && value !== null && typeof value === "object" && !Array.isArray(value);
}

function serializeTree(node: Record<string, Json>, depth = 0): string {
  checkDepth(depth);
  const { name, attributes, children } = node;
  if (typeof name !== "string" || !xmlName.test(name) || !isObject(attributes) || !Array.isArray(children)) {
    throw new Error("Une entrée XML doit contenir un nom valide, des attributs et une liste d’enfants.");
  }
  const properties = Object.entries(attributes).map(([key, value]) => {
    if (!xmlName.test(key) || typeof value !== "string") throw new Error("Un attribut XML est invalide.");
    return ` ${key}="${xmlAttribute(value)}"`;
  }).join("");
  const contents = children.map((item) => {
    if (typeof item === "string") return xmlChars(item);
    if (isObject(item)) return serializeTree(item, depth + 1);
    throw new Error("Un enfant XML doit être un texte ou un élément.");
  }).join("");
  return contents ? `<${name}${properties}>${contents}</${name}>` : `<${name}${properties}/>`;
}

function jsonElement(name: string, value: Json, depth = 0): string {
  checkDepth(depth);
  const valid = xmlName.test(name) && !name.includes(":");
  const tag = valid ? name : "entry";
  const key = valid ? "" : ` key="${xmlAttribute(name)}"`;
  const contents = Array.isArray(value) ? value.map((item) => jsonElement("item", item, depth + 1)).join("")
    : isObject(value) ? Object.entries(value).map(([property, item]) => jsonElement(property, item, depth + 1)).join("")
    : value === null ? "" : xmlChars(String(value));
  return `<${tag}${key}>${contents}</${tag}>`;
}

function normalizeYaml(value: unknown, depth = 0): Json {
  checkDepth(depth);
  if (Array.isArray(value)) return value.map((item) => normalizeYaml(item, depth + 1));
  if (value instanceof Map) {
    return Object.fromEntries([...value].map(([key, entry]) => {
      if (typeof key !== "string") throw new Error("Utilisez des clés textuelles dans le YAML destiné au JSON.");
      return [key, normalizeYaml(entry, depth + 1)];
    }));
  }
  if (typeof value === "bigint") {
    const number = Number(value);
    if (!Number.isSafeInteger(number)) throw new Error("Une valeur entière est trop grande pour être convertie avec précision.");
    return number;
  }
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  throw new Error("Le YAML contient une valeur qui ne peut pas être représentée en JSON.");
}

export function convertData(source: string, from: Syntax, to: Syntax) {
  if (from === "txt") {
    const bytes = new TextEncoder().encode(source);
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 8192) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    }
    return btoa(binary);
  }
  if (from === "base64") {
    try {
      const binary = atob(source.replace(/\s/g, ""));
      return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
    } catch {
      throw new Error("Choisissez une chaîne Base64 valide qui représente du texte UTF-8.");
    }
  }
  if (from === "xml") return JSON.stringify(xmlTree(parseXml(source).documentElement), null, 2);
  if (from === "yaml") {
    const yaml = parseDocument(source, { intAsBigInt: true });
    if (yaml.errors.length) throw new Error(yaml.errors[0].message);
    return JSON.stringify(normalizeYaml(yaml.toJS({ mapAsMap: true, maxAliasCount: 30 })), null, 2);
  }
  const json = JSON.parse(source, (_key, value: unknown) => {
    if (typeof value === "number" && (!Number.isFinite(value) || Number.isInteger(value) && !Number.isSafeInteger(value))) {
      throw new Error("Un nombre JSON dépasse la précision prise en charge.");
    }
    return value;
  }) as Json;
  if (to === "yaml") return stringify(json, { lineWidth: 0 });
  const xml = isObject(json) && "name" in json && "attributes" in json && "children" in json
    ? serializeTree(json) : jsonElement("root", json);
  parseXml(xml);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${xml}`;
}
