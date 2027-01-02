import { expect, test } from "vitest";
import { whenLabel } from "../lib/format";
import { endOfPeriod, precisionOf, PRECISION_MARK, timeOf } from "./rules";
import { completions, goalProgress, inYear, monthly, withoutMonth } from "./stats";
import type { Entry, Experience } from "./types";

const exp = (finished_on: string | null, at_time: string | null): Experience =>
  ({ id: "x", outcome: "concluida", season_number: null, started_on: null, finished_on, at_time, ratings: [], quotes: [], photos: [], created_at: "2027-01-02T00:00:00Z" }) as unknown as Experience;
const book = (id: string, e: Experience) => ({ work_id: id, work: { id, kind: "livro", title: id }, title: id, experiences: [e] }) as unknown as Entry;

test("mostra só o que a pessoa lembra", () => {
  expect(whenLabel(exp("2019-12-31", PRECISION_MARK.ano), true)).toBe("2019");
  expect(whenLabel(exp("2019-05-31", PRECISION_MARK.mes))).toBe("mai 2019");
  expect(whenLabel(exp("2019-05-31", PRECISION_MARK.mes), true)).toBe("maio de 2019");
  expect(whenLabel(exp("2019-05-31", "21:30:00"), true)).toBe("31 de maio de 2019");
  expect(whenLabel(exp(null, null))).toBe("sem data");
  expect(timeOf(exp("2019-12-31", PRECISION_MARK.ano))).toBe("");
  expect([precisionOf(exp("2019-05-31", "00:00:00")), timeOf(exp("2019-05-31", "00:00:00"))]).toEqual(["dia", "00:00"]);
});

test("o fim do período respeita fevereiro e nunca passa de hoje", () => {
  expect([endOfPeriod(2024, 2, "2027-01-02"), endOfPeriod(2019, null, "2027-01-02"), endOfPeriod(2027, null, "2027-01-02")]).toEqual(["2024-02-29", "2019-12-31", "2027-01-02"]);
});

test("só o ano conta no ano e na meta, mas não inventa um mês; sem data não conta em ano nenhum", () => {
  const all = completions([book("a", exp("2026-12-31", PRECISION_MARK.ano)), book("b", exp("2026-05-31", PRECISION_MARK.mes)), book("c", exp(null, null))]);
  const y = inYear(all, 2026), goal = goalProgress({ year: 2026, kind: "livro", target: 5, count_mode: "unicas" }, all, "2027-01-02");
  expect([y.length, inYear(all, 2027).length, withoutMonth(y), goal.done]).toEqual([2, 0, 1, 2]);
  expect(monthly(y).map((m) => m.livro)).toEqual([0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  expect(goal.months.reduce((a, b) => a + b)).toBe(1);
});
