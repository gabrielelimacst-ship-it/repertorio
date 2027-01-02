import { experienceDate, precisionOf } from "../domain/rules";
import type { Entry, Kind, Outcome, Status, Work, Experience } from "../domain/types";

export const KIND: Record<Kind, { one: string; many: string; fem: boolean; time: string }> = {
  filme: { one: "filme", many: "filmes", fem: false, time: "assistidos" },
  serie: { one: "série", many: "séries", fem: true, time: "finalizadas" },
  livro: { one: "livro", many: "livros", fem: false, time: "lidos" },
};
/** Emoji acompanha a palavra, nunca fica no lugar dela. */
export const KIND_EMOJI: Record<Kind, string> = { livro: "📚", filme: "🍿", serie: "📺" };
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`;
export const kindCount = (n: number, k: Kind) => plural(n, KIND[k].one, KIND[k].many);

export function statusLabel(s: Status, k: Kind): string {
  const read = k === "livro", a = KIND[k].fem ? "a" : "o";
  return {
    quero: read ? "Quero ler" : "Quero ver", espera: "Na lista de espera", consumindo: read ? "Lendo" : "Assistindo", pausado: `Pausad${a}`,
    concluido: read ? "Li" : k === "filme" ? "Assisti" : "Terminei", abandonado: "Larguei", repetido: read ? "Relido" : `Revist${a}`,
  }[s];
}
export const STATUSES: Status[] = ["quero", "espera", "consumindo", "pausado", "concluido", "repetido", "abandonado"];
const OUTCOME: Record<Kind, Record<Outcome, string>> = {
  filme: { concluida: "Assisti", em_andamento: "Comecei", abandonada: "Larguei" },
  serie: { concluida: "Terminei", em_andamento: "Estou vendo", abandonada: "Larguei" },
  livro: { concluida: "Li", em_andamento: "Estou lendo", abandonada: "Larguei" },
};
export const outcomeLabel = (o: Outcome, k: Kind) => OUTCOME[k][o];
/** como cada mundo chama as mesmas telas */
export const WORLD: Record<Kind, { name: string; library: string; diary: string; ongoing: string; emptyDiary: string }> = {
  filme: { name: "Filmes", library: "Seus filmes", diary: "Diário de sessões", ongoing: "Começou e não terminou", emptyDiary: "Comece pelo último filme que você viu. Só a data já basta." },
  serie: { name: "Séries", library: "Suas séries", diary: "Diário de séries", ongoing: "Assistindo", emptyDiary: "Comece pela última temporada que você viu. Só a data já basta." },
  livro: { name: "Livros", library: "Seus livros", diary: "Diário de leitura", ongoing: "Lendo agora", emptyDiary: "Comece pelo último livro que você leu. Só a data já basta." },
};

const nf = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nfMax1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
export const num = (n: number) => nf.format(n);
export const upTo1 = (n: number) => nfMax1.format(n);
export const score = (n: number | null | undefined) => (n == null ? "–" : n === 10 ? "10" : nf1.format(n));

/** Datas são guardadas como AAAA-MM-DD, sem fuso: o dia que a pessoa escolheu é o dia que aparece. */
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** "sábado, 2 de janeiro" */
export const todayLabel = () => new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
const local = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
export const longDate = (iso: string) => local(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
export const shortDate = (iso: string) => local(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "").replace(" de ", " ");
export const monthYear = (iso: string) => cap(local(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }));
export const weekday = (iso: string) => local(iso).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
/** Quando foi, com a precisão que a pessoa deu: "2019", "maio de 2019", "20 de março de 2026" ou "sem data". */
export function whenLabel(e: Experience, long = false): string {
  const d = experienceDate(e), p = precisionOf(e);
  if (!d) return "sem data";
  if (p === "ano") return d.slice(0, 4);
  if (p === "mes") return long ? monthYear(d).toLowerCase() : `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
  return long ? longDate(d) : d.slice(0, 4) === today().slice(0, 4) ? shortDate(d) : `${shortDate(d)} ${d.slice(0, 4)}`;
}
export const MONTH_NAMES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export const duration = (min: number) => (min < 60 ? `${min} min` : `${num(Math.floor(min / 60))} h${min % 60 ? ` ${min % 60} min` : ""}`);
export function language(code: string | null): string | null {
  if (!code) return null;
  try { return cap(new Intl.DisplayNames(["pt-BR"], { type: "language" }).of(code) ?? code); } catch { return code; }
}
export const SOURCE: Record<Work["source"], string> = { tmdb: "TMDB", google_books: "Google Books", open_library: "Open Library", manual: "cadastro manual" };

export const byline = (w: Pick<Entry["work"], "kind" | "year"> & Partial<Pick<Work, "authors" | "directors" | "creators">>) =>
  [(w.kind === "livro" ? w.authors : w.kind === "filme" ? w.directors : w.creators)?.slice(0, 2).join(", "), w.year].filter(Boolean).join(" · ");
