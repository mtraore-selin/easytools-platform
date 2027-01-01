import { expect, it } from "vitest";
import { convertData } from "./data-formats";

it("reconstruit l’arbre XML et conserve les textes, attributs et espaces de noms", () => {
  const input = '<r xmlns:n="urn:exemple" attr="a&#10;b">Avant<n:p><![CDATA[<texte>]]></n:p>Après<vide/></r>';
  const json = convertData(input, "xml", "json");
  expect(JSON.parse(json)).toEqual({
    name: "r", attributes: { "xmlns:n": "urn:exemple", attr: "a\nb" },
    children: ["Avant", { name: "n:p", attributes: {}, children: ["<texte>"] }, "Après", { name: "vide", attributes: {}, children: [] }],
  });
  expect(convertData(convertData(json, "json", "xml"), "xml", "json")).toBe(json);
  expect(convertData('{"prénom":"Élodie","avec espace":[2,null]}', "json", "xml"))
    .toContain('<prénom>Élodie</prénom><entry key="avec espace"><item>2</item><item></item></entry>');
  expect(() => convertData("<!DOCTYPE note><note/>", "xml", "json")).toThrow("DOCTYPE");
  expect(() => convertData("<a><b></a>", "xml", "json")).toThrow("mal formé");
  expect(() => convertData('{"name":"r","attributes":{"x":4},"children":[]}', "json", "xml")).toThrow("attribut");
});

it("convertit les types JSON du YAML et refuse les entrées ambiguës ou numériques hors précision", () => {
  const yaml = 'nom: Élodie\nactif: true\nmesures: [12, 4.5, null]\n';
  const json = convertData(yaml, "yaml", "json");
  expect(JSON.parse(json)).toEqual({ nom: "Élodie", actif: true, mesures: [12, 4.5, null] });
  expect(convertData(convertData(json, "json", "yaml"), "yaml", "json")).toBe(json);
  expect(() => convertData("a: 1\na: 2", "yaml", "json")).toThrow();
  expect(() => convertData("1: note", "yaml", "json")).toThrow("clés textuelles");
  expect(() => convertData("n: 9007199254740993", "yaml", "json")).toThrow("précision");
  expect(() => convertData("n: .inf", "yaml", "json")).toThrow("représentée");
  expect(() => convertData('{"n":9007199254740993}', "json", "yaml")).toThrow("précision");
});

it("encode et restitue le texte UTF-8 en Base64", () => {
  const source = "Équivalence 🧪";
  const encoded = convertData(source, "txt", "base64");
  expect(convertData(encoded, "base64", "txt")).toBe(source);
  expect(() => convertData("~invalide", "base64", "txt")).toThrow("Base64");
});
