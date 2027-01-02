import type { Criterion, Profile } from "./types";

/** O jeito de avaliar livros que veio do Ninho: cinco critérios, de uma a cinco estrelas. No banco, cada estrela vale 2 pontos de 10. */
export const NINHO = ["✍️ Escrita & Estilo", "🧵 Narrativa & Estrutura", "🎭 Desenvolvimento de personagens", "💥 Impacto & Envolvimento", "✨ Originalidade"];
export const REACTIONS = ["🤩 Favorito!", "😊 Gostei muito", "🙂 Gostei", "😐 Foi ok", "😕 Não curti"];

/** Reação sugerida pelas estrelas, com os mesmos cortes do Ninho. */
export function reactionFor(score: number | null): string | null {
  if (!score) return null;
  const stars = score / 2;
  return stars >= 4.5 ? REACTIONS[0] : stars >= 3.5 ? REACTIONS[1] : stars >= 2.5 ? REACTIONS[3] : REACTIONS[4];
}

export type BookMode = "estrelas" | "barras";
export const bookMode = (p: Profile): BookMode => p.settings.livros?.modo ?? "estrelas";

/** Trocar de modo guarda os critérios em uso e traz de volta os do outro. Nada é apagado, e as notas antigas não mudam. */
export function switchMode(to: BookMode, settings: Profile["settings"], criteria: Criterion[], newId: () => string) {
  const from: BookMode = to === "estrelas" ? "barras" : "estrelas", books = criteria.filter((c) => c.kind === "livro");
  const saved = settings.livros?.criterios ?? {};
  let target = saved[to] ?? [];
  const fresh: Criterion[] = [];
  if (!books.some((c) => target.includes(c.id))) {
    // primeira vez nas estrelas: cria os cinco critérios; nas barras: fica com o que houver
    if (to === "estrelas") NINHO.forEach((name, i) => fresh.push({ id: target[i] ?? newId(), kind: "livro", name, weight: 1, position: i, archived: false }));
    target = to === "estrelas" ? fresh.map((c) => c.id) : books.map((c) => c.id);
  }
  const using = books.filter((c) => !c.archived && !target.includes(c.id)).map((c) => c.id);
  const rows = [...fresh, ...books.flatMap((c) => {
    const archived = target.includes(c.id) ? false : c.archived || using.includes(c.id);
    return archived === c.archived ? [] : [{ id: c.id, kind: c.kind, name: c.name, weight: c.weight, position: c.position, archived }];
  })];
  return { rows, settings: { ...settings, livros: { modo: to, criterios: { ...saved, [to]: target, [from]: using.length ? using : saved[from] ?? [] } } } };
}
