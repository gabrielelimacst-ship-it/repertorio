import type { Curation, Entry, Experience, Kind, Outcome, Rating, Status } from "./types";

/** Nota = Σ(nota × peso) ÷ Σ(pesos), só com critérios avaliados. O banco refaz esta conta ao salvar; aqui é a prévia. */
export function weightedScore(items: { weight: number; score: number | null | undefined }[]): number | null {
  const rated = items.filter((i) => i.score != null);
  const total = rated.reduce((a, i) => a + i.weight, 0);
  return total ? rated.reduce((a, i) => a + i.score! * i.weight, 0) / total : null;
}

/** A nota geral dada à mão, quando existe, vale mais que a média. */
export const ratingValue = (r: Rating) => r.manual_score ?? r.weighted_score;
export const currentRating = (e: Experience): Rating | undefined => e.ratings[e.ratings.length - 1];
export const experienceScore = (e: Experience) => { const r = currentRating(e); return r ? ratingValue(r) : null; };
/**
 * Até onde a pessoa lembra da data. Sem dia não existe horário, então os segundos do campo de horário dizem a precisão:
 * 00:00:01 = só mês e ano, 00:00:02 = só o ano. Assim a informação viaja na mesma linha, sem outra coluna.
 * A data guardada é o último dia do período (ou hoje, se ele ainda não acabou) e nunca é mostrada como dia.
 */
export type Precision = "dia" | "mes" | "ano";
export const PRECISION_MARK = { dia: null, mes: "00:00:01", ano: "00:00:02" } as const;
export const precisionOf = (e: Pick<Experience, "at_time" | "finished_on">): Precision =>
  !e.finished_on ? "dia" : e.at_time === PRECISION_MARK.ano ? "ano" : e.at_time === PRECISION_MARK.mes ? "mes" : "dia";
/** horário de verdade, sem confundir com a marca de precisão */
export const timeOf = (e: Experience) => (precisionOf(e) === "dia" ? e.at_time?.slice(0, 5) ?? "" : "");
/** último dia do mês ou do ano, sem passar de hoje */
export function endOfPeriod(year: number, month: number | null, today: string): string {
  const m = month ?? 12, last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const end = `${year}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return end > today ? today : end;
}
export const experienceDate = (e: Experience) => e.finished_on ?? e.started_on;

/** Sem data vem primeiro: "não lembro quando" é tratado como o registro mais antigo. */
export const byDate = (a: Experience, b: Experience) =>
  (experienceDate(a) ?? "").localeCompare(experienceDate(b) ?? "") || (a.at_time ?? "").localeCompare(b.at_time ?? "") || a.created_at.localeCompare(b.created_at);

/** Nota da obra = a da experiência completa avaliada mais recente (temporada só conta se não houver outra). */
export function entryScore(experiences: Experience[]): number | null {
  const rated = [...experiences].sort(byDate).filter((e) => experienceScore(e) != null);
  const e = rated.filter((x) => x.season_number == null).pop() ?? rated.pop();
  return e ? experienceScore(e) : null;
}

/** Status sugerido depois de um registro. Terminar uma temporada nunca conclui a série. */
export function statusAfter(outcome: Outcome, season: number | null, current: Status | undefined, finishedBefore: boolean): Status {
  if (outcome === "abandonada") return "abandonado";
  if (outcome === "concluida" && season == null) return finishedBefore ? "repetido" : "concluido";
  if (season != null && (current === "concluido" || current === "repetido")) return current;
  return "consumindo";
}

export const isFinished = (e: Experience) => e.outcome === "concluida" && e.season_number == null;

/** Temporadas conhecidas: as do catálogo ou, no cadastro manual, a quantidade informada. */
export const seasonNumbers = (e: Entry): number[] =>
  e.work.seasons.length ? e.work.seasons.map((s) => s.number) : Array.from({ length: e.work.seasons_count ?? 0 }, (_, i) => i + 1);
/** Terminar a série inteira equivale a ter visto todas. */
export const seasonsSeen = (e: Entry): Set<number> =>
  new Set(e.experiences.some(isFinished) ? seasonNumbers(e) : e.experiences.flatMap((x) => (x.outcome === "concluida" && x.season_number != null ? x.season_number : [])));

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export const matches = (haystack: (string | null | undefined)[], needle: string) => {
  const h = fold(haystack.filter(Boolean).join(" "));
  return fold(needle).split(/\s+/).every((w) => h.includes(w));
};

/** Outras edições do mesmo livro que já estão na biblioteca (mesmo título principal e autor em comum). */
export function otherEditions(entries: Entry[], book: { title: string; authors?: string[]; original_title?: string | null }, exceptId?: string): Entry[] {
  const main = (t: string) => fold(t.split(":")[0]).trim();
  const authors = (book.authors ?? []).map(fold);
  return entries.filter((e) => e.work.kind === "livro" && e.work_id !== exceptId && main(e.work.title) === main(book.title) &&
    e.work.authors.some((a) => authors.includes(fold(a))));
}

export function sortCuration(c: Curation, entry: (id: string) => Entry | undefined) {
  const rows = c.curation_items.flatMap((i) => { const e = entry(i.work_id); return e ? [{ item: i, entry: e }] : []; });
  const cmp: Record<Curation["sort_mode"], (a: (typeof rows)[0], b: (typeof rows)[0]) => number> = {
    manual: (a, b) => a.item.position - b.item.position,
    nota: (a, b) => (b.entry.score ?? -1) - (a.entry.score ?? -1),
    data: (a, b) => b.item.added_at.localeCompare(a.item.added_at),
    titulo: (a, b) => a.entry.title.localeCompare(b.entry.title, "pt-BR"),
  };
  return rows.sort(cmp[c.sort_mode]);
}

export const people = (e: Entry): string[] =>
  e.work.kind === "livro" ? e.work.authors : e.work.kind === "filme" ? e.work.directors : e.work.creators;

export const KINDS: Kind[] = ["filme", "serie", "livro"];
