import { isFinished, otherEditions, sameTitle } from "./rules";
import type { Entry } from "./types";

/** Um livro como o Ninho o guarda. */
interface Raw { id?: number; t?: string; a?: string; g?: string; pg?: number | string; st?: string; di?: string; df?: string; rl?: number; r?: Record<string, number>; rx?: string; an?: string }
export interface NinhoBook {
  key: string; title: string; authors: string[]; genres: string[]; pages: number | null; status: "quero" | "consumindo" | "concluido";
  started: string | null; finished: string | null; again: boolean;
  /** estrelas de 1 a 5, na ordem dos cinco critérios; null = não avaliado */
  stars: (number | null)[]; reaction: string | null; analysis: string | null;
}

const ORDER = ["esc", "nar", "per", "imp", "ori"];
const STATUS: Record<string, NinhoBook["status"]> = { q: "quero", l: "consumindo", f: "concluido" };
const date = (d: unknown) => (typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) ? d : null);
const list = (s: unknown) => (typeof s === "string" ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);

function tryJson(text: string): unknown { try { return JSON.parse(text); } catch { return undefined; } }

/** Acha a lista de livros em qualquer embrulho que o Supabase dê: linhas, colunas ou texto dentro de texto. */
function findBooks(v: unknown, depth = 0): Raw[] | null {
  if (depth > 6 || v == null) return null;
  if (typeof v === "string") return findBooks(tryJson(v), depth + 1);
  if (Array.isArray(v)) {
    if (v.length && v.every((x) => x && typeof x === "object" && typeof (x as Raw).t === "string" && "st" in x)) return v as Raw[];
    for (const x of v) { const r = findBooks(x, depth + 1); if (r) return r; }
    return null;
  }
  if (typeof v === "object") for (const x of Object.values(v)) { const r = findBooks(x, depth + 1); if (r) return r; }
  return null;
}

/** Lê o que foi copiado (JSON, CSV ou tabela). Devolve null quando não há livros do Ninho ali. */
export function parseNinho(text: string): NinhoBook[] | null {
  const a = text.indexOf("["), b = text.lastIndexOf("]"), cut = a >= 0 && b > a ? text.slice(a, b + 1) : "";
  const raw = findBooks(tryJson(text)) ?? findBooks(tryJson(cut)) ?? findBooks(tryJson(cut.replaceAll('""', '"')));
  return raw && raw.filter((x) => x.t!.trim()).map((x, i) => {
    const status = STATUS[x.st ?? ""] ?? "quero", finished = status === "concluido" ? date(x.df) : null, started = status === "quero" ? null : date(x.di), pages = Math.round(Number(x.pg));
    return {
      key: String(x.id ?? i), title: x.t!.trim(), authors: list(x.a), genres: list(x.g), pages: pages > 0 ? pages : null, status, finished,
      started: started && finished && started > finished ? null : started, again: !!x.rl,
      stars: ORDER.map((k) => { const n = Number(x.r?.[k]); return n >= 1 && n <= 5 ? n : null; }), reaction: x.rx?.trim() || null, analysis: x.an?.trim() || null,
    };
  });
}

/** Edições encontradas que são mesmo este livro: título igual e autor compatível. Mesmo número de páginas vem primeiro. */
export function sameBook<H extends { title: string; authors?: string[]; pages?: number; cover_url?: string }>(b: NinhoBook, hits: H[]): H[] {
  const words = (s: string[]) => s.join(" ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const mine = words(b.authors), rank = (h: H) => (b.pages && h.pages === b.pages ? 2 : 0) + (h.cover_url ? 1 : 0);
  return hits.filter((h) => sameTitle(h.title, b.title) && (!mine.length || words(h.authors ?? []).some((w) => mine.includes(w)))).sort((x, y) => rank(y) - rank(x));
}

/** O livro já está na biblioteca? "pular" evita registrar a mesma leitura duas vezes. */
export function already(b: NinhoBook, entries: Entry[]): { entry?: Entry; skip: boolean } {
  const books = entries.filter((e) => e.work.kind === "livro");
  const entry = b.authors.length ? otherEditions(books, { title: b.title, authors: b.authors })[0] : books.find((e) => sameTitle(e.work.title, b.title));
  if (!entry) return { skip: false };
  const has = entry.experiences;
  return { entry, skip: b.status === "quero" || (b.status === "concluido" ? has.some(isFinished) : has.length > 0) };
}
