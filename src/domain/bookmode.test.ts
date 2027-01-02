import { expect, test } from "vitest";
import { NINHO, reactionFor, REACTIONS, switchMode } from "./bookmode";
import type { Criterion } from "./types";

const c = (id: string, over: Partial<Criterion> = {}): Criterion => ({ id, kind: "livro", name: id, weight: 1, position: 0, archived: false, ...over });
const apply = (list: Criterion[], rows: Criterion[]) => [...list.map((x) => rows.find((r) => r.id === x.id) ?? x), ...rows.filter((r) => !list.some((x) => x.id === r.id))];
const active = (list: Criterion[]) => list.filter((x) => !x.archived).map((x) => x.id).sort();

test("trocar para estrelas e voltar devolve exatamente os critérios que estavam em uso", () => {
  let n = 0;
  const start = [c("Escrita", { weight: 2 }), c("Ritmo"), c("Velho", { archived: true }), c("Roteiro", { kind: "filme" })];
  const a = switchMode("estrelas", { inicio: ["metas"] }, start, () => `n${n++}`), one = apply(start, a.rows);
  expect(a.settings.inicio).toEqual(["metas"]);
  expect(one.filter((x) => !x.archived && x.kind === "livro").map((x) => x.name)).toEqual(NINHO);
  const b = switchMode("barras", a.settings, one, () => "x"), two = apply(one, b.rows);
  expect(active(two)).toEqual(active(start));
  expect(two.find((x) => x.id === "Escrita")!.weight).toBe(2);
  const d = switchMode("estrelas", b.settings, two, () => "nao-deveria-criar"), three = apply(two, d.rows);
  expect(active(three)).toEqual(active(one));
  expect(three).toHaveLength(one.length);
});

test("se a gravação falhar no meio, repetir a troca não duplica nem perde critérios", () => {
  let n = 0;
  const start = [c("Escrita"), c("Ritmo")], a = switchMode("estrelas", {}, start, () => `n${n++}`), one = apply(start, a.rows);
  // os critérios foram gravados, mas o perfil não: a pessoa toca de novo
  const again = switchMode("barras", a.settings, one, () => "x");
  expect(active(apply(one, again.rows))).toEqual(["Escrita", "Ritmo"]);
});

test("reação sugerida usa os cortes do Ninho, em estrelas", () => {
  expect([9, 7, 5, 4.9, null].map(reactionFor)).toEqual([REACTIONS[0], REACTIONS[1], REACTIONS[3], REACTIONS[4], null]);
});
