import { useState } from "react";
import { Art, Logo } from "../components/Art";
import { experienceDate, KINDS } from "../domain/rules";
import { completions, countByKind, inYear } from "../domain/stats";
import { useLoadLibrary } from "../lib/data";
import { cap, KIND, today } from "../lib/format";
import { WORLD_OF } from "../lib/world";

/** A primeira visita do dia abre no verbete; as seguintes vão direto ao que interessa. */
export function Entrada() {
  const [opened, setOpened] = useState(() => localStorage.getItem("abertura") === today());
  return opened ? <Home /> : (
    <main className="opening">
      <h1><Logo /></h1>
      <p><i>s.m.</i> Conjunto de obras que uma pessoa <mark>conhece a fundo.</mark></p>
      <p className="hand">devorou, largou no meio ou jura que leu</p>
      <p><b>Ex.:</b> Tenho um repertô <mark>vasto.</mark></p>
      <p className="hand">com 9 séries pela metade</p>
      <button type="button" className="btn" onClick={() => { localStorage.setItem("abertura", today()); setOpened(true); }}>Abrir o meu</button>
    </main>
  );
}

function Home() {
  const { data, error, refetch, isFetching } = useLoadLibrary();
  const year = Number(today().slice(0, 4)), counts = data && countByKind(inYear(completions(data.entries), year));
  const here = localStorage.getItem("mundo");
  // a última vez que a pessoa escreveu algo sobre uma obra
  const last = data?.entries.flatMap((e) => e.experiences.map((x) => ({ e, text: x.comments || x.impressions, at: experienceDate(x) ?? "" }))).filter((n) => n.text).sort((a, b) => b.at.localeCompare(a.at))[0];
  return (
    <main className="home">
      <header className="home-head"><h1><Logo /><span className="sr">: escolha livros, filmes ou séries</span></h1><a href="#/tudo/perfil" aria-label="Perfil"><Art n="perfil" /></a></header>
      <nav className="rows" aria-label="Categorias">{(["livro", "filme", "serie"] as const satisfies typeof KINDS).map((k) => {
        const now = data?.entries.filter((e) => e.work.kind === k && e.status === "consumindo").length ?? 0;
        return (
          <a key={k} href={`#/${WORLD_OF[k]}`} className={here === WORLD_OF[k] ? "row on" : "row"}><b>{cap(KIND[k].many)}</b>
            <span>{counts && <><big>{counts[k]}<span className="sr"> em {year}</span></big>{now > 0 && <small>{now} no meio</small>}</>}</span><Art n={k} /></a>
        );
      })}</nav>
      {last && <a className="last" href={`#/${WORLD_OF[last.e.work.kind]}/obra/${last.e.work_id}`}>Sua última nota<b>{last.e.title}</b><q>{last.text}</q></a>}
      <footer className="home-foot">{error && !data ? <><p role="alert">{error.message}</p><button type="button" className="btn ghost" disabled={isFetching} onClick={() => refetch()}>Tentar de novo</button></> : <>
        <a className="btn ghost" href="#/tudo/buscar">Acrescentar</a><p><a href="#/tudo">Ver tudo junto</a></p></>}</footer>
    </main>
  );
}
