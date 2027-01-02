import { expect, test } from "vitest";
import { parseNinho, sameBook } from "./ninho";

const books = [
  { id: 1, t: "Torto arado", a: "Itamar Vieira Junior", g: "Romance, Drama", pg: 264, st: "f", di: "2026-03-01", df: "2026-03-20", rl: 1, r: { esc: 5, nar: 4, per: 0, imp: 5 }, rx: "🤩 Favorito!", an: 'Ela disse "fica", [e] ficou.\nFim.' },
  { id: 2, t: "Na fila", st: "q", r: {}, pg: 0 },
  { id: 3, t: "Aberto", st: "l", di: "2026-12-01" },
];
const json = JSON.stringify(books);

test("entende os formatos em que o Supabase copia o resultado", () => {
  const plain = parseNinho(json)!;
  expect(plain).toHaveLength(3);
  for (const text of [JSON.stringify([{ livros: books }]), JSON.stringify([{ livros: json }]), `livros\n"${json.replaceAll('"', '""')}"`, `| livros |\n| --- |\n| ${json} |`]) expect(parseNinho(text)).toEqual(plain);
  for (const text of ["", "oi", "[]", '[{"id":1}]', "supabase/migrations/x.sql"]) expect(parseNinho(text)).toBeNull();
});

test("traduz cada campo sem inventar o que falta", () => {
  const [a, b, c] = parseNinho(json)!;
  expect(a).toMatchObject({ status: "concluido", started: "2026-03-01", finished: "2026-03-20", again: true, genres: ["Romance", "Drama"], stars: [5, 4, null, 5, null], reaction: "🤩 Favorito!" });
  expect(a.analysis).toContain("[e] ficou");
  expect(b).toMatchObject({ status: "quero", pages: null, authors: [], stars: [null, null, null, null, null], finished: null, analysis: null });
  expect(c).toMatchObject({ status: "consumindo", started: "2026-12-01", finished: null });
});

test("só aceita edição com o mesmo título e autor, e prefere a de mesmas páginas", () => {
  const [a] = parseNinho(json)!;
  const hits = [{ title: "Torto Arado: romance", authors: ["Itamar Vieira Júnior"], pages: 300, cover_url: "x" }, { title: "Torto arado", authors: ["Itamar Vieira Junior"], pages: 264 }, { title: "Torto arado: resumo", authors: ["Outra Pessoa"] }, { title: "Salvar o fogo", authors: ["Itamar Vieira Junior"] }];
  expect(sameBook(a, hits).map((h) => h.pages)).toEqual([264, 300]);
});
