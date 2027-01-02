import { expect, test } from "vitest";
import { coverSources, excerpt, fileName, starsOf, wrap } from "./card";

const len = (s: string) => s.length;
test("quebra o texto sem passar da largura, mesmo com palavra enorme", () => {
  expect(wrap("Memórias póstumas de Brás Cubas", 17, len)).toEqual(["Memórias póstumas", "de Brás Cubas"]);
  const lines = wrap("Pneumoultramicroscopicossilico e fim", 10, len);
  expect(lines.every((l) => l.length <= 10)).toBe(true);
  expect(lines.join("").replace(/ /g, "")).toBe("Pneumoultramicroscopicossilicoefim");
  expect(wrap("", 10, len)).toEqual([]);
});
test("nota de 0 a 10 vira 1 a 5", () => {
  expect([0, 2, 6.9, 8.7, 9, 10].map(starsOf)).toEqual([1, 1, 3, 4, 5, 5]);
  expect(starsOf(null)).toBeNull();
});
test("o trecho acaba no fim de uma frase", () => {
  expect(excerpt("Curta.")).toBe("Curta.");
  const first = "Esta é a primeira frase, que tem um bom tamanho.";
  expect(excerpt(`${first} ${"palavra ".repeat(40)}`)).toBe(first);
  expect(excerpt("palavra ".repeat(40)).endsWith("palavra…")).toBe(true);
});
test("capas do Google passam pelo nosso endereço; as outras vão direto", () => {
  expect(coverSources("https://books.google.com/books/content?id=a&zoom=1")).toEqual(["/capa-google?id=a&zoom=1&fife=w800", "/capa-google?id=a&zoom=1"]);
  expect(coverSources("https://image.tmdb.org/t/p/w500/x.jpg")[0]).toBe("https://image.tmdb.org/t/p/w780/x.jpg");
  expect(coverSources("https://covers.openlibrary.org/b/id/1-L.jpg")).toEqual(["https://covers.openlibrary.org/b/id/1-L.jpg"]);
});
test("nome do arquivo sem acento nem símbolo", () => expect(fileName("Tudo é Rio?", "capa")).toBe("reperto-capa-tudo-e-rio.png"));
