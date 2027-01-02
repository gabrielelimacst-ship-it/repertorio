import { useState } from "react";
import { Link } from "react-router-dom";
import { Columns, Legend } from "../components/charts";
import { RegisterSheet, type Target } from "../components/RegisterSheet";
import { FilmStrip, SeasonBoard } from "../components/heroes";
import { Shelf } from "../components/Shelf";
import { Art } from "../components/Art";
import { Cover, Empty, Head, WorkCard, YearStepper } from "../components/ui";
import { experienceDate } from "../domain/rules";
import { countByKind, goalProgress, inYear, monthly, summary, withoutMonth } from "../domain/stats";
import type { Entry, Experience } from "../domain/types";
import { useLibrary } from "../lib/data";
import { KIND, kindCount, MONTHS, shortDate, num, plural, statusLabel, today, upTo1, WORLD } from "../lib/format";
import { useKinds, useWorld } from "../lib/world";

export const BLOCKS = { andamento: "Em andamento", ritmo: "Mês a mês", favoritos: "Favoritos", melhores: "Melhores notas" };
export type Block = keyof typeof BLOCKS;
export const blocksOf = (s: { inicio?: string[] }) => (s.inicio?.filter((b) => b in BLOCKS) as Block[] | undefined) ?? (Object.keys(BLOCKS) as Block[]);

export const targetOf = (e: Entry): Target => ({ work_id: e.work_id, title: e.title, kind: e.work.kind, seasons: e.work.seasons, entry: e });

const EMPTY = {
  filme: ["O rolo ainda está em branco. Cada filme que você assistir vira um quadro aqui.", "Nenhum filme em {ano} ainda."],
  serie: ["Aqui você vai ver em que temporada parou, série por série.", "Nenhuma série em curso ou com movimento em {ano}."],
  livro: ["Sua estante começa vazia. Cada livro que você terminar vira uma lombada aqui.", "Nenhum livro terminado em {ano} ainda."],
  tudo: ["Sua estante começa vazia. Cada filme, série ou livro que você terminar vira uma lombada aqui.", "Nada terminado em {ano} ainda."],
};

export function Inicio() {
  const lib = useLibrary(), world = useWorld(), kinds = useKinds();
  const now = Number(today().slice(0, 4));
  const [year, setYear] = useState(now);
  const [reg, setReg] = useState<{ target: Target; exp?: Experience; season?: number }>();
  const items = inYear(lib.done, year), counts = countByKind(items);
  const goals = lib.goals.filter((g) => g.year === year).map((g) => ({ g, p: goalProgress(g, lib.done, today()) }));
  const ongoing = lib.entries.filter((e) => e.status === "consumindo");
  const best = [...new Set(items.map((c) => c.entry))].filter((e) => e.score != null).sort((a, b) => b.score! - a.score!).slice(0, 6);
  const favorites = lib.entries.filter((e) => e.is_favorite).slice(-12).reverse();
  const ghosts = goals.reduce((a, x) => a + x.p.remaining, 0);

  const s = summary(lib.entries, items);
  // séries: primeiro o que está em curso, depois o que teve movimento no ano
  const moved = (e: Entry) => e.experiences.some((x) => experienceDate(x)?.startsWith(String(year)));
  const board = world === "serie" ? [...ongoing, ...lib.entries.filter((e) => e.status === "pausado"), ...lib.entries.filter((e) => !["consumindo", "pausado"].includes(e.status) && moved(e))].slice(0, 12) : [];
  const seasons = lib.entries.flatMap((e) => e.experiences).filter((x) => x.season_number != null && x.outcome === "concluida" && experienceDate(x)?.startsWith(String(year))).length;
  const extra = world === "livro" ? s.pages > 0 && <><b>{num(s.pages)}</b> páginas</> : world === "filme" ? s.minutes > 0 && <><b>{num(s.minutes / 60)}</b> horas de tela</> : world === "serie" && seasons > 0 && <><b>{seasons}</b> {seasons === 1 ? "temporada" : "temporadas"}</>;
  const registerSeason = (e: Entry, season?: number) => setReg({ target: targetOf(e), season, exp: e.experiences.findLast((x) => x.outcome === "em_andamento" && x.season_number === season) });
  const filled = world === "serie" ? board.length > 0 : items.length + ghosts > 0;

  const searchLabel = world ? `Buscar ${KIND[world].many}` : "Procurar uma obra";

  const sections: Record<Block, React.ReactNode> = {
    andamento: world !== "serie" && ongoing.length > 0 && (
      <ul className="ongoing">{ongoing.map((e) => {
        const exp = e.experiences.findLast((x) => x.outcome === "em_andamento");
        return <li key={e.work_id}><Link to={`/obra/${e.work_id}`} className="mini"><Cover src={e.cover} title={e.title} /></Link>
          <div><Link to={`/obra/${e.work_id}`} className="strong">{e.title}</Link><p className="muted small">{exp?.started_on ? `Desde ${shortDate(exp.started_on)}` : statusLabel(e.status, e.work.kind)}{exp?.season_number ? `, temporada ${exp.season_number}` : ""}</p>
            <button type="button" className="btn small ghost" onClick={() => setReg({ target: targetOf(e), exp })}>{exp ? (e.work.kind === "filme" ? "Assisti até o fim" : "Terminei") : "Registrar"}</button></div></li>;
      })}</ul>
    ),
    ritmo: items.length > 0 && <><Columns labels={MONTHS.map((m) => m[0].toUpperCase())} names={MONTHS} data={monthly(items)} kinds={kinds} />{withoutMonth(items) > 0 && <p className="muted small">{plural(withoutMonth(items), "obra está", "obras estão")} só com o ano e não {withoutMonth(items) === 1 ? "aparece" : "aparecem"} em nenhum mês.</p>}</>,
    favoritos: favorites.length > 0 && <div className="row-scroll">{favorites.map((e) => <WorkCard key={e.work_id} entry={e} />)}</div>,
    melhores: best.length > 0 && <div className="row-scroll">{best.map((e) => <WorkCard key={e.work_id} entry={e} />)}</div>,
  };

  return (
    <>
      <section className="hero">
        <Head title="Seu ano" sub="O que passou por você até aqui."><YearStepper year={year} onChange={setYear} /></Head>
        <div className="hero-head">
          <p className="counts">{kinds.map((k) => <span key={k}><b>{counts[k]}</b> {counts[k] === 1 ? KIND[k].one : KIND[k].many}</span>)}{extra && <span>{extra}</span>}</p>
          {filled && <Link className="btn" to="/buscar">{searchLabel}</Link>}
        </div>
        <section className="card"><h2 className="goals-title">Metas do ano</h2>
        <div className="goals">
          {goals.map(({ g, p }) => (
            <Link to="/metas" key={g.kind} className="goal"><span><b>{p.done}</b> de {kindCount(g.target, g.kind)}</span>
              <span className={`meter k-${g.kind}`} role="img" aria-label={`${p.pct}%`}><i style={{ width: `${Math.min(100, p.pct)}%` }} /></span>
              <small className="muted">{p.remaining === 0 ? "Meta cumprida" : p.perMonth == null ? `Fechou em ${p.pct}%` : `Faltam ${p.remaining}, cerca de ${upTo1(p.perMonth)} por mês`}</small></Link>
          ))}
          {!goals.length && <p className="muted">Nenhuma meta para {year}. <Link to="/metas">Definir uma</Link>, se quiser.</p>}
        </div></section>
        <div className="stage card">
          {filled ? world === "filme" ? <FilmStrip items={items} empty={ghosts} /> : world === "serie" ? <SeasonBoard entries={board} onRegister={registerSeason} /> : <Shelf items={items} ghosts={ghosts} /> : <div className="shelf-empty"><Art n="sofa" /><p>{EMPTY[world ?? "tudo"][lib.entries.length ? 1 : 0].replace("{ano}", String(year))}</p><Link className="btn" to="/buscar">{searchLabel}</Link></div>}
          {items.length > 0 && (!world || world === "livro") && <div className="hero-foot">{!world && <Legend />}<p>Quanto mais alta a lombada, maior a nota. Quanto mais larga, mais tempo.{ghosts > 0 && " Os contornos são o que falta para as metas."}{world === "livro" && items.some((c) => c.entry.is_favorite) && " As vermelhas são as suas favoritas."}</p></div>}
        </div>
      </section>
      <div className="page blocks">
        {blocksOf(lib.profile.settings).map((b) => sections[b] && <section key={b} className={`block b-${b}`}><h2>{b === "andamento" && world ? WORLD[world].ongoing : BLOCKS[b]}{b === "ritmo" || b === "melhores" ? <small> em {year}</small> : null}</h2>{sections[b]}</section>)}
        {!lib.entries.length && <Empty title="Comece por um só"><p>{world === "livro" ? "O último livro que você leu já serve." : world === "filme" ? "O último filme que você viu já serve." : world === "serie" ? "A última série que você viu já serve." : "A última coisa que você viu ou leu já serve."} O resto entra quando der vontade.</p></Empty>}
      </div>
      {reg && <RegisterSheet target={reg.target} exp={reg.exp} season={reg.season} finish={!!reg.exp} onClose={() => setReg(undefined)} />}
    </>
  );
}
