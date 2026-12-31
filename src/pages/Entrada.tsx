import { completions, countByKind, inYear } from "../domain/stats";
import type { Kind } from "../domain/types";
import { useLoadLibrary } from "../lib/data";
import { kindCount, plural, today } from "../lib/format";
import { WORLD_OF } from "../lib/world";

/** Três objetos desenhados: claquete, televisão e livro aberto. */
const ART: Record<Kind, React.ReactNode> = {
  filme: <><path d="M22 74h116v62a8 8 0 01-8 8H30a8 8 0 01-8-8z" fill="#fff" /><path d="M22 74h116v16H22z" fill="#e8487f" /><g transform="rotate(-13 22 72)"><path d="M22 50h116v22H22z" fill="#fff" /><path d="M36 50h17l-13 22H23zM70 50h17L74 72H57zM104 50h17l-13 22H91z" fill="#e8487f" /></g><path d="M69 104v26l24-13z" fill="#4a1026" /></>,
  serie: <><path d="M54 20l24 28M108 16L82 48" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><rect x="16" y="46" width="128" height="88" rx="14" fill="#fff" /><rect x="28" y="58" width="82" height="64" rx="8" fill="#5b86ee" /><path d="M28 104l30-46h26l-42 64h-6a8 8 0 01-8-8z" fill="#86a6f5" /><circle cx="127" cy="72" r="7" fill="#142a5c" /><circle cx="127" cy="94" r="7" fill="#142a5c" /><path d="M42 134h14l-6 14H38zM104 134h14l4 14h-12z" fill="#fff" /></>,
  livro: <><path d="M80 48C62 34 38 32 14 36v88c24-4 48-2 66 12 18-14 42-16 66-12V36c-24-4-48-2-66 12z" fill="#e0ab3a" /><path d="M80 44C64 30 44 27 24 29v86c20-2 40 1 56 14z" fill="#fff" /><path d="M80 44c16-14 36-17 56-15v86c-20-2-40 1-56 14z" fill="#e4e9e5" /><path d="M36 48c11 0 22 2 32 8M36 64c11 0 22 2 32 8M36 80c11 0 22 2 32 8" stroke="#16302b" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".45" /><path d="M108 29h16v42l-8-8-8 8z" fill="#c4901a" /></>,
};
const DOORS: [Kind, string][] = [["livro", "Livros"], ["filme", "Filmes"], ["serie", "Séries"]];

export function Entrada() {
  const { data, error, refetch, isFetching } = useLoadLibrary();
  const year = Number(today().slice(0, 4)), counts = data && countByKind(inYear(completions(data.entries), year));
  return (
    <main className="doors">
      <h1 className="sr">Repertório: escolha livros, filmes ou séries</h1>
      {DOORS.map(([k, name]) => {
        const now = data?.entries.filter((e) => e.work.kind === k && e.status === "consumindo").length ?? 0;
        return (
          <a key={k} href={`#/${WORLD_OF[k]}`} className={`door w-${WORLD_OF[k]}`}>
            <svg viewBox="0 0 160 160" aria-hidden="true">{ART[k]}</svg>
            <span><b>{name}</b><small>{counts ? [`${kindCount(counts[k], k)} em ${year}`, now > 0 && plural(now, "em andamento", "em andamento")].filter(Boolean).join(" · ") : " "}</small></span>
          </a>
        );
      })}
      <footer className="doors-foot">{error && !data ? <><span role="alert">{error.message}</span><button type="button" className="link" disabled={isFetching} onClick={() => refetch()}>Tentar de novo</button></> : <><a href="#/tudo">Ver tudo junto</a><a href="#/tudo/perfil">Perfil</a></>}</footer>
    </main>
  );
}
