import { createContext, useContext } from "react";
import { KINDS } from "../domain/rules";
import type { Kind } from "../domain/types";
import type { Library } from "./data";

/** Cada "mundo" é um endereço: #/filmes, #/series, #/livros. #/tudo junta os três. */
export const WORLDS = { filmes: "filme", series: "serie", livros: "livro", tudo: null } as const;
export type WorldId = keyof typeof WORLDS;
export const WORLD_OF: Record<Kind, WorldId> = { filme: "filmes", serie: "series", livro: "livros" };

export const worldFromHash = (hash: string): WorldId | null => {
  const id = hash.replace(/^#?\//, "").split(/[/?]/)[0];
  return Object.hasOwn(WORLDS, id) ? (id as WorldId) : null;
};

export const WorldContext = createContext<Kind | null>(null);
/** a categoria do mundo atual; null em "tudo junto" */
export const useWorld = () => useContext(WorldContext);
export const useKinds = (): Kind[] => { const k = useWorld(); return k ? [k] : KINDS; };

/** A biblioteca vista de dentro de um mundo: só o que é daquela categoria. */
export function only(lib: Library, kind: Kind | null): Library {
  if (!kind) return lib;
  const entries = lib.entries.filter((e) => e.work.kind === kind), byId = new Map(entries.map((e) => [e.work_id, e]));
  return {
    ...lib, entries, byId, done: lib.done.filter((c) => c.entry.work.kind === kind), goals: lib.goals.filter((g) => g.kind === kind),
    criteria: lib.criteria.filter((c) => c.kind === kind), activities: lib.activities.filter((a) => a.work_id && byId.has(a.work_id)),
    // listas podem misturar categorias: aqui aparecem as que têm algo deste mundo e as que ainda estão vazias
    curations: lib.curations.filter((c) => !c.curation_items.length || c.curation_items.some((i) => byId.has(i.work_id))),
  };
}
