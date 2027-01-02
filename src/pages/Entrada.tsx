import { KINDS } from "../domain/rules";
import { completions, countByKind, inYear } from "../domain/stats";
import type { Kind } from "../domain/types";
import { useLoadLibrary } from "../lib/data";
import { kindCount, plural, today } from "../lib/format";
import { WORLD_OF } from "../lib/world";

/** Três ícones provisórios, em tons neutros até existir a identidade visual: claquete, televisão e livro aberto. */
const ART: Record<Kind, React.ReactNode> = {
  filme: <><path className="face" d="M22 74h116v62a8 8 0 01-8 8H30a8 8 0 01-8-8z" /><path className="mark" d="M22 74h116v16H22z" /><g transform="rotate(-13 22 72)"><path className="face" d="M22 50h116v22H22z" /><path className="mark" d="M36 50h17l-13 22H23zM70 50h17L74 72H57zM104 50h17l-13 22H91z" /></g><path className="mark" d="M69 104v26l24-13z" /></>,
  serie: <><path className="line" d="M54 20l24 28M108 16L82 48" strokeWidth="6" /><rect className="face" x="16" y="46" width="128" height="88" rx="14" /><rect className="mark" x="28" y="58" width="82" height="64" rx="8" /><path className="tone" d="M28 104l30-46h26l-42 64h-6a8 8 0 01-8-8z" /><circle className="mark" cx="127" cy="72" r="7" /><circle className="mark" cx="127" cy="94" r="7" /><path className="face" d="M42 134h14l-6 14H38zM104 134h14l4 14h-12z" /></>,
  livro: <><path className="mark" d="M80 48C62 34 38 32 14 36v88c24-4 48-2 66 12 18-14 42-16 66-12V36c-24-4-48-2-66 12z" /><path className="face" d="M80 44C64 30 44 27 24 29v86c20-2 40 1 56 14z" /><path className="tone" d="M80 44c16-14 36-17 56-15v86c-20-2-40 1-56 14z" /><path className="mark" d="M108 29h16v42l-8-8-8 8z" /></>,
};
/** do mais distante ao mais próximo: a ordem também é a de leitura */
const DOORS: [Kind, string][] = [["serie", "Séries"], ["filme", "Filmes"], ["livro", "Livros"]];
const DEPTH = 9;

/** O mesmo desenho empilhado em profundidade: as cópias de trás formam a espessura. */
const Solid = ({ kind }: { kind: Kind }) => (
  <span className="solid" aria-hidden="true">{Array.from({ length: DEPTH }, (_, i) => <svg key={i} viewBox="0 0 160 160" className={i === DEPTH - 1 ? "" : "edge"} style={{ transform: `translateZ(${(i - DEPTH + 1) * 3}px)` }}>{ART[kind]}</svg>)}</span>
);

export function Entrada() {
  const { data, error, refetch, isFetching } = useLoadLibrary();
  const year = Number(today().slice(0, 4)), counts = data && countByKind(inYear(completions(data.entries), year));
  return (
    <main className="doors">
      <h1 className="sr">Repertório: escolha séries, filmes ou livros</h1>
      <div className="far" aria-hidden="true">{[...KINDS, ...KINDS].map((k, i) => <svg key={i} viewBox="0 0 160 160">{ART[k]}</svg>)}</div>
      {DOORS.map(([k, name]) => {
        const now = data?.entries.filter((e) => e.work.kind === k && e.status === "consumindo").length ?? 0;
        return (
          <a key={k} href={`#/${WORLD_OF[k]}`} className={`door d-${k}`}>
            <Solid kind={k} />
            <span><b>{name}</b><small>{counts ? [`${kindCount(counts[k], k)} em ${year}`, now > 0 && plural(now, "em andamento", "em andamento")].filter(Boolean).join(" · ") : " "}</small></span>
          </a>
        );
      })}
      <footer className="doors-foot">{error && !data ? <><span role="alert">{error.message}</span><button type="button" className="link" disabled={isFetching} onClick={() => refetch()}>Tentar de novo</button></> : <><a href="#/tudo">Ver tudo junto</a><a href="#/tudo/perfil">Perfil</a></>}</footer>
    </main>
  );
}
