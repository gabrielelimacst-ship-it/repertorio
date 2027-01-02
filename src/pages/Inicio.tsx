import { useState } from "react";
import { Link } from "react-router-dom";
import { Columns, Legend } from "../components/charts";
import { RegisterSheet, type Target } from "../components/RegisterSheet";
import { FilmStrip, SeasonBoard } from "../components/heroes";
import { Shelf } from "../components/Shelf";
import { Cover, Empty, WorkCard, YearStepper } from "../components/ui";
import { experienceDate } from "../domain/rules";
import { countByKind, goalProgress, inYear, monthly, summary, withoutMonth } from "../domain/stats";
import type { Activity, Entry, Experience } from "../domain/types";
import { useLibrary } from "../lib/data";
import { KIND, kindCount, MONTHS, score, shortDate, num, plural, statusLabel, today, upTo1, whenLabel, WORLD } from "../lib/format";
import { useKinds, useWorld } from "../lib/world";

export const BLOCKS = { andamento: "Em andamento", metas: "Metas do ano", ritmo: "Mês a mês", favoritos: "Favoritos", melhores: "Melhores notas", atividade: "Últimas atividades" };
export type Block = keyof typeof BLOCKS;
export const blocksOf = (s: { inicio?: string[] }) => (s.inicio?.filter((b) => b in BLOCKS) as Block[] | undefined) ?? (Object.keys(BLOCKS) as Block[]);

export const targetOf = (e: Entry): Target => ({ work_id: e.work_id, title: e.title, kind: e.work.kind, seasons: e.work.seasons, entry: e });

function activityText(a: Activity, e: Entry | undefined) {
  const p = a.payload as { para?: Entry["status"]; status?: Entry["status"]; resultado?: Experience["outcome"]; temporada?: number; nota?: number };
  if (a.verb === "avaliou") return `Nota ${score(p.nota)}`;
  if (a.verb === "registrou") return `${p.resultado === "em_andamento" ? "Começou" : p.resultado === "abandonada" ? "Largou" : e?.work.kind === "filme" ? "Assistiu" : e?.work.kind === "livro" ? "Leu" : "Terminou"}${p.temporada ? ` a temporada ${p.temporada}` : ""}`;
  if (a.verb === "adicionou") return "Entrou na biblioteca";
  return p.para && e ? `Agora: ${statusLabel(p.para, e.work.kind).toLowerCase()}` : "Mudou de status";
}

const EMPTY = {
  filme: ["O rolo ainda está em branco. Cada filme que você assistir vira um quadro aqui.", "Nenhum filme em {ano} ainda."],
  serie: ["Aqui você vai ver em que temporada parou, série por série.", "Nenhuma série em curso ou com movimento em {ano}."],
  livro: ["Sua estante começa vazia. Cada livro que você terminar vira uma lombada aqui.", "Nenhum livro terminado em {ano} ainda."],
  tudo: ["Sua estante começa vazia. Cada filme, série ou livro que você terminar vira uma lombada aqui.", "Nada terminado em {ano} ainda."],
};

/** Um registro gera várias atividades (entrou, mudou de status, avaliou) na mesma transação: aqui viram uma linha só. */
function moments(list: Activity[]) {
  return [...Map.groupBy(list, (a) => `${a.work_id} ${a.created_at}`).values()].map((g) => {
    const main = g.find((a) => a.verb === "registrou") ?? g.find((a) => a.verb !== "avaliou"), note = g.find((a) => a.verb === "avaliou");
    return { ...g[0], exp: (g.find((a) => a.verb === "registrou")?.payload as { experiencia?: string } | undefined)?.experiencia, texts: (e: Entry) => [main, note].flatMap((a) => (a ? activityText(a, e) : [])).join(", ").replace(", Nota", ", nota") };
  });
}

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

  const sections: Record<Block, React.ReactNode> = {
    andamento: world !== "serie" && ongoing.length > 0 && (
      <ul className="ongoing">{ongoing.map((e) => {
        const exp = e.experiences.findLast((x) => x.outcome === "em_andamento");
        return <li key={e.work_id}><Link to={`/obra/${e.work_id}`} className="mini"><Cover src={e.cover} title={e.title} kind={e.work.kind} /></Link>
          <div><Link to={`/obra/${e.work_id}`} className="strong">{e.title}</Link><p className="muted small">{exp?.started_on ? `Desde ${shortDate(exp.started_on)}` : statusLabel(e.status, e.work.kind)}{exp?.season_number ? `, temporada ${exp.season_number}` : ""}</p>
            <button type="button" className="btn small ghost" onClick={() => setReg({ target: targetOf(e), exp })}>{exp ? (e.work.kind === "filme" ? "Assisti até o fim" : "Terminei") : "Registrar"}</button></div></li>;
      })}</ul>
    ),
    metas: (
      <div className="goals">
        {goals.map(({ g, p }) => (
          <Link to="/metas" key={g.kind} className="goal"><span><b>{p.done}</b> de {kindCount(g.target, g.kind)}</span>
            <span className={`meter k-${g.kind}`} role="img" aria-label={`${p.pct}%`}><i style={{ width: `${Math.min(100, p.pct)}%` }} /></span>
            <small className="muted">{p.remaining === 0 ? "Meta cumprida" : p.perMonth == null ? `Fechou em ${p.pct}%` : `Faltam ${p.remaining}, cerca de ${upTo1(p.perMonth)} por mês`}</small></Link>
        ))}
        {!goals.length && <p className="muted">Nenhuma meta para {year}. <Link to="/metas">Definir uma</Link>, se quiser.</p>}
      </div>
    ),
    ritmo: items.length > 0 && <><Columns labels={MONTHS.map((m) => m[0].toUpperCase())} names={MONTHS} data={monthly(items)} kinds={kinds} />{withoutMonth(items) > 0 && <p className="muted small">{plural(withoutMonth(items), "obra está", "obras estão")} só com o ano e não {withoutMonth(items) === 1 ? "aparece" : "aparecem"} em nenhum mês.</p>}</>,
    favoritos: favorites.length > 0 && <div className="row-scroll">{favorites.map((e) => <WorkCard key={e.work_id} entry={e} />)}</div>,
    melhores: best.length > 0 && <div className="row-scroll">{best.map((e) => <WorkCard key={e.work_id} entry={e} />)}</div>,
    atividade: lib.activities.length > 0 && (
      <ul className="activity">{moments(lib.activities).slice(0, 6).map((a) => { const e = lib.byId.get(a.work_id ?? ""); const x = e?.experiences.find((x) => x.id === a.exp); return e && <li key={a.id}><time className="muted small">{x ? whenLabel(x) : shortDate(new Date(a.created_at).toLocaleDateString("sv"))}</time><Link to={`/obra/${e.work_id}`}>{e.title}</Link><span className="muted">{a.texts(e)}</span></li>; })}</ul>
    ),
  };

  return (
    <>
      <section className="hero">
        <div className="hero-head">
          <YearStepper year={year} onChange={setYear} />
          <h1>{kinds.map((k) => <span key={k}><b>{counts[k]}</b> {counts[k] === 1 ? KIND[k].one : KIND[k].many}</span>)}{extra && <span>{extra}</span>}</h1>
        </div>
        {filled ? world === "filme" ? <FilmStrip items={items} empty={ghosts} /> : world === "serie" ? <SeasonBoard entries={board} onRegister={registerSeason} /> : <Shelf items={items} ghosts={ghosts} /> : <div className="shelf-empty"><p>{EMPTY[world ?? "tudo"][lib.entries.length ? 1 : 0].replace("{ano}", String(year))}</p><Link className="btn light" to="/buscar">{world ? `Buscar ${KIND[world].many}` : "Procurar uma obra"}</Link></div>}
        {items.length > 0 && (!world || world === "livro") && <div className="hero-foot">{!world && <Legend />}<p>Quanto mais alta a lombada, maior a nota. Quanto mais larga, mais tempo.{ghosts > 0 && " Os contornos são o que falta para as metas."}</p></div>}
      </section>
      <div className="page blocks">
        {blocksOf(lib.profile.settings).map((b) => sections[b] && <section key={b} className={`block b-${b}`}><h2>{b === "andamento" && world ? WORLD[world].ongoing : BLOCKS[b]}{b === "ritmo" || b === "melhores" ? <small> em {year}</small> : null}</h2>{sections[b]}</section>)}
        {!lib.entries.length && <Empty title="Três jeitos de começar"><p>{world === "livro" ? "Registre o último livro que leu, o que está lendo agora ou um que quer ler." : world ? `Registre ${world === "filme" ? "o último filme que viu" : "a última temporada que viu"}, guarde algo para ver depois ou só dê uma olhada na busca.` : "Registre a última coisa que você terminou, guarde algo que quer ver ou ler, ou só dê uma olhada nas buscas."}</p></Empty>}
      </div>
      {reg && <RegisterSheet target={reg.target} exp={reg.exp} season={reg.season} finish={!!reg.exp} onClose={() => setReg(undefined)} />}
    </>
  );
}
