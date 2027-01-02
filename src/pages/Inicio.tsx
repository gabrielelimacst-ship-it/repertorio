import { useState } from "react";
import { Link } from "react-router-dom";
import { Columns, Legend } from "../components/charts";
import { RegisterSheet, type Target } from "../components/RegisterSheet";
import { FilmStrip, SeasonBoard } from "../components/heroes";
import { Shelf } from "../components/Shelf";
import { Cover, Empty, Emoji, Head, Sheet, WorkCard, yearOptions, YearTitle } from "../components/ui";
import { experienceDate } from "../domain/rules";
import { countByKind, goalProgress, inYear, monthly, summary, withoutMonth } from "../domain/stats";
import type { Entry, Experience, Kind } from "../domain/types";
import { useLibrary } from "../lib/data";
import { KIND, kindCount, MONTHS, shortDate, num, plural, statusLabel, today, upTo1, WORLD } from "../lib/format";
import { useKinds, useWorld } from "../lib/world";
import { GoalCard } from "./Metas";

export const BLOCKS = { andamento: "Em andamento", ritmo: "Mês a mês", favoritos: "Favoritos", melhores: "Melhores notas" };
export const BLOCK_EMOJI: Record<Block, string> = { andamento: "⏳", ritmo: "📅", favoritos: "🤩", melhores: "🏆" };
export type Block = keyof typeof BLOCKS;
export const blocksOf = (s: { inicio?: string[] }) => (s.inicio?.filter((b) => b in BLOCKS) as Block[] | undefined) ?? (Object.keys(BLOCKS) as Block[]);

export const targetOf = (e: Entry): Target => ({ work_id: e.work_id, title: e.title, kind: e.work.kind, seasons: e.work.seasons, entry: e });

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
  const [goalOf, setGoalOf] = useState<Kind[]>();
  const years = yearOptions([...lib.done.map((c) => c.date?.slice(0, 4)), ...lib.goals.map((g) => g.year)], year);

  const s = summary(lib.entries, items);
  // séries: primeiro o que está em curso, depois o que teve movimento no ano
  const moved = (e: Entry) => e.experiences.some((x) => experienceDate(x)?.startsWith(String(year)));
  const board = world === "serie" ? [...ongoing, ...lib.entries.filter((e) => e.status === "pausado"), ...lib.entries.filter((e) => !["consumindo", "pausado"].includes(e.status) && moved(e))].slice(0, 12) : [];
  const seasons = lib.entries.flatMap((e) => e.experiences).filter((x) => x.season_number != null && x.outcome === "concluida" && experienceDate(x)?.startsWith(String(year))).length;
  const extra = world === "livro" ? s.pages > 0 && <><b>{num(s.pages)}</b> páginas</> : world === "filme" ? s.minutes > 0 && <><b>{num(s.minutes / 60)}</b> horas de tela</> : world === "serie" && seasons > 0 && <><b>{seasons}</b> {seasons === 1 ? "temporada" : "temporadas"}</>;
  const registerSeason = (e: Entry, season?: number) => setReg({ target: targetOf(e), season, exp: e.experiences.findLast((x) => x.outcome === "em_andamento" && x.season_number === season) });
  const filled = world === "serie" ? board.length > 0 : items.length > 0;

  const searchLabel = world ? `Buscar ${KIND[world].many}` : "Buscar obra";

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
        <Head title={<YearTitle year={year} options={years} onChange={setYear} />} sub="O que passou por você até aqui."><Link className="btn mini-btn" to="/buscar">{searchLabel}</Link></Head>
        <div className="hero-head">
          <p className="counts">{kinds.map((k) => <span key={k}><b>{counts[k]}</b> {counts[k] === 1 ? KIND[k].one : KIND[k].many}</span>)}{extra && <span>{extra}</span>}</p>
        </div>
        <section className="card"><h2 className="goals-title"><Emoji>🎯</Emoji> Metas do ano</h2>
        <div className="goals">
          {goals.map(({ g, p }) => (
            <button type="button" key={g.kind} className="goal" onClick={() => setGoalOf([g.kind])}><span><b>{p.done}</b> de {kindCount(g.target, g.kind)}</span>
              <span className={`meter k-${g.kind}`} role="img" aria-label={`${p.pct}%`}><i style={{ width: `${Math.min(100, p.pct)}%` }} /></span>
              <small className="muted">{p.remaining === 0 ? "Meta cumprida 🎉" : p.perMonth == null ? `Fechou em ${p.pct}%` : `Faltam ${p.remaining}, cerca de ${upTo1(p.perMonth)} por mês`}</small></button>
          ))}
          {!goals.length && <p className="muted">Nenhuma meta para {year}. <button type="button" className="link" onClick={() => setGoalOf(kinds)}>Definir uma</button>, se quiser.</p>}
        </div></section>
        {filled && <div className="stage card">
          {world === "filme" ? <FilmStrip items={items} /> : world === "serie" ? <SeasonBoard entries={board} onRegister={registerSeason} /> : <Shelf items={items} />}
          {items.length > 0 && (!world || world === "livro") && <div className="hero-foot">{!world && <Legend />}<p>Quanto mais alta a lombada, maior a nota. Quanto mais larga, mais tempo.{world === "livro" && items.some((c) => c.entry.is_favorite) && " As vermelhas são as suas favoritas."}</p></div>}
        </div>}
      </section>
      <div className="page blocks">
        {blocksOf(lib.profile.settings).map((b) => sections[b] && <section key={b} className={`block b-${b}`}><h2><Emoji>{b === "andamento" && world === "livro" ? "📖" : BLOCK_EMOJI[b]}</Emoji> {b === "andamento" && world ? WORLD[world].ongoing : BLOCKS[b]}{b === "ritmo" || b === "melhores" ? <small> em {year}</small> : null}</h2>{sections[b]}</section>)}
        {!lib.entries.length && <Empty draw title="Comece por um só"><p>{world === "livro" ? "O último livro que você leu já serve." : world === "filme" ? "O último filme que você viu já serve." : world === "serie" ? "A última série que você viu já serve." : "A última coisa que você viu ou leu já serve."} O resto entra quando der vontade.</p><Link className="btn small" to="/buscar">{searchLabel}</Link></Empty>}
      </div>
      {goalOf && <Sheet title={`Meta de ${year}`} onClose={() => setGoalOf(undefined)}>{goalOf.map((k) => <GoalCard key={k} kind={k} year={year} />)}</Sheet>}
      {reg && <RegisterSheet target={reg.target} exp={reg.exp} season={reg.season} finish={!!reg.exp} onClose={() => setReg(undefined)} />}
    </>
  );
}
