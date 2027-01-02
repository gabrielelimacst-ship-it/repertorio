import { useState } from "react";
import { Link } from "react-router-dom";
import { Bars, Columns, Histogram } from "../components/charts";
import { Empty, Head, Pick, Tabs } from "../components/ui";
import { experienceDate, KINDS } from "../domain/rules";
import { bestRated, countByKind, distribution, inYear, MIN_SAMPLE, monthly, rank, summary, withoutMonth, type Ranked } from "../domain/stats";
import type { Entry, Kind } from "../domain/types";
import { useLibrary } from "../lib/data";
import { cap, KIND, MONTHS, num, plural, score } from "../lib/format";
import { useWorld } from "../lib/world";

export function Numeros() {
  const lib = useLibrary(), world = useWorld();
  const years = [...new Set(lib.done.flatMap((c) => c.date?.slice(0, 4) ?? []))].sort().reverse();
  const [year, setYear] = useState(""), [kind, setKind] = useState<Kind | "tudo">(world ?? "tudo");
  const ofKind = lib.done.filter((c) => kind === "tudo" || c.entry.work.kind === kind);
  const cs = year ? inYear(ofKind, Number(year)) : ofKind, s = summary(lib.entries.filter((e) => kind === "tudo" || e.work.kind === kind), cs);
  const kinds = kind === "tudo" ? KINDS : [kind];
  const seasons = lib.entries.flatMap((e) => e.experiences).filter((x) => x.season_number != null && x.outcome === "concluida" && (!year || experienceDate(x)?.startsWith(year))).length;
  const genres = rank(s.works, (e) => e.genres), best = bestRated(genres);
  const top = (title: string, k: Kind[], f: (e: Entry) => string[], min = 1) => {
    const r = kinds.some((x) => k.includes(x)) ? rank(s.works.filter((e) => k.includes(e.work.kind)), f).filter((x) => x.count >= min).slice(0, 6) : [];
    return r.length > 0 && <section className="block" key={title}><h2>{title}</h2><Bars rows={r.map(row)} /></section>;
  };
  const byYear = [...years].reverse();
  if (!lib.done.length) return <div className="page"><Head title="Números" sub="As contas do que você viu e leu." /><Empty title="Ainda não há o que contar"><p>Uma obra terminada já abre a conta. Vale uma antiga.</p><Link className="btn" to="/buscar">Registrar algo</Link></Empty></div>;
  return (
    <div className="page">
      <Head title="Números" sub="As contas do que você viu e leu." />
      <div className="filters"><Pick label="Período" any="Desde sempre" value={year} onChange={setYear} options={years.map((y) => [y, y])} />
        {!world && <Tabs label="Categoria" value={kind} onChange={setKind} options={[["tudo", "Tudo"], ...KINDS.map((k): [Kind, string] => [k, cap(KIND[k].many)])]} />}</div>
      {!cs.length ? <Empty title="Nada terminado neste recorte"><button type="button" className="btn small ghost" onClick={() => { setYear(""); setKind(world ?? "tudo"); }}>Ver tudo</button></Empty> : <>
        <dl className="figures">
          <div><dt>{s.works.length === 1 ? "Obra terminada" : "Obras terminadas"}</dt><dd>{num(s.works.length)}</dd></div>
          {s.mean != null && <div><dt>Nota média</dt><dd>{score(s.mean)}</dd></div>}
          {s.minutes > 0 && <div><dt>Horas de tela</dt><dd>{num(s.minutes / 60)}</dd></div>}
          {s.pages > 0 && <div><dt>Páginas lidas</dt><dd>{num(s.pages)}</dd></div>}
          {kinds.includes("serie") && seasons > 0 && <div><dt>{seasons === 1 ? "Temporada registrada" : "Temporadas registradas"}</dt><dd>{num(seasons)}</dd></div>}
          {s.repeats > 0 && <div><dt>{s.repeats === 1 ? "Repetição" : "Repetições"}</dt><dd>{num(s.repeats)}</dd></div>}
          {!year && s.dropped > 0 && <div><dt>Abandonadas</dt><dd>{num(s.dropped)}</dd></div>}
        </dl>
        {s.unknown > 0 && <p className="muted small">{plural(s.unknown, "obra não tem", "obras não têm")} duração ou número de páginas no catálogo e {s.unknown === 1 ? "ficou" : "ficaram"} fora das horas e páginas.</p>}
        <div className="two">
          {year ? <section className="block span"><h2>Mês a mês</h2><Columns labels={MONTHS.map((m) => m[0].toUpperCase())} names={MONTHS} data={monthly(cs)} kinds={kinds} />{withoutMonth(cs) > 0 && <p className="muted small">{plural(withoutMonth(cs), "obra está", "obras estão")} só com o ano e não {withoutMonth(cs) === 1 ? "aparece" : "aparecem"} em nenhum mês.</p>}</section>
            : years.length > 0 && <section className="block span"><h2>Ano a ano</h2><Columns labels={byYear} data={byYear.map((y) => countByKind(inYear(ofKind, Number(y))))} kinds={kinds} /></section>}
          {genres.length > 0 && <section className="block"><h2>O que você mais consome</h2><Bars rows={genres.slice(0, 8).map(row)} /></section>}
          {s.scores.length > 0 && <section className="block"><h2>De que você mais gosta</h2>{best.length ? <><Bars max={10} format={score} rows={best.slice(0, 8).map((r) => ({ name: r.name, value: r.score!, note: plural(r.rated, "obra", "obras") }))} /><p className="muted small">Nota média por gênero, só com {MIN_SAMPLE} ou mais obras avaliadas.</p></> : <p className="muted">Ainda é cedo para dizer. Um gênero entra aqui quando tiver pelo menos {MIN_SAMPLE} obras avaliadas.</p>}</section>}
          {s.scores.length > 0 && <section className="block"><h2>Como você distribui as notas</h2><Histogram data={distribution(s.scores)} /></section>}
          {top("Direção", ["filme"], (e) => e.work.directors)}{top("Autoria", ["livro"], (e) => e.work.authors)}{top("Elenco que se repete", ["filme", "serie"], (e) => e.work.cast_members, 2)}
        </div></>}
    </div>
  );
}
const row = (r: Ranked) => ({ name: r.name, value: r.count });
