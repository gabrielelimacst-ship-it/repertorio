import { useState } from "react";
import { Link } from "react-router-dom";
import { RegisterSheet } from "../components/RegisterSheet";
import { Cover, Empty, Head, KindMark, Pick, Score, Tabs } from "../components/ui";
import { byDate, experienceDate, experienceScore, isFinished, KINDS, precisionOf } from "../domain/rules";
import type { Entry, Experience, Kind } from "../domain/types";
import { useLibrary } from "../lib/data";
import { cap, KIND, monthYear, outcomeLabel, weekday, whenLabel, WORLD } from "../lib/format";
import { useWorld } from "../lib/world";
import { targetOf } from "./Inicio";
import { ExperienceBody } from "./Obra";

export function Diario() {
  const { entries } = useLibrary(), world = useWorld();
  const [year, setYear] = useState(""), [kind, setKind] = useState<Kind | "tudo">("tudo"), [limit, setLimit] = useState(60);
  const [edit, setEdit] = useState<{ entry: Entry; exp: Experience }>();
  const all = entries.flatMap((entry) => entry.experiences.map((exp) => ({ entry, exp }))).sort((a, b) => byDate(b.exp, a.exp));
  const years = [...new Set(all.flatMap((x) => experienceDate(x.exp)?.slice(0, 4) ?? []))];
  const rows = all.filter((x) => (kind === "tudo" || x.entry.work.kind === kind) && (!year || (year === "sem" ? !experienceDate(x.exp) : experienceDate(x.exp)?.startsWith(year))));
  const months = Map.groupBy(rows.slice(0, limit), (x) => { const d = experienceDate(x.exp); return !d ? "Sem data" : precisionOf(x.exp) === "ano" ? `${d.slice(0, 4)}, sem o mês` : monthYear(d); });
  return (
    <div className="page narrow">
      <Head title={world ? WORLD[world].diary : "Diário"} sub="Quando foi e o que ficou." />
      {!all.length ? <Empty draw title="Seu diário está em branco"><p>{world ? WORLD[world].emptyDiary : "Comece pela última coisa que você viu ou leu. Só a data já basta."}</p><Link className="btn" to="/buscar">Registrar agora</Link></Empty> : <>
        <div className="filters">{!world && <Tabs label="Categoria" value={kind} onChange={setKind} options={[["tudo", "Tudo"], ...KINDS.map((k): [Kind, string] => [k, cap(KIND[k].many)])]} />}
          <Pick label="Período" any="Todos os anos" value={year} onChange={setYear} options={[...years.map((y): [string, string] => [y, y]), ...(all.some((x) => !experienceDate(x.exp)) ? [["sem", "Sem data"] as [string, string]] : [])]} /></div>
        {!rows.length && <Empty title="Nada neste período"><button type="button" className="btn small ghost" onClick={() => { setYear(""); setKind("tudo"); }}>Ver tudo</button></Empty>}
        {[...months].map(([month, xs]) => <section key={month} className="diary-month"><h2>{month}</h2><ol>{xs.map(({ entry, exp }) => {
          const d = experienceDate(exp), again = isFinished(exp) && entry.experiences.filter(isFinished)[0] !== exp;
          return <li key={exp.id} className="diary"><time dateTime={d?.slice(0, { dia: 10, mes: 7, ano: 4 }[precisionOf(exp)])}>{d && precisionOf(exp) === "dia" ? <><b>{Number(d.slice(8, 10))}</b><small>{weekday(d)}</small></> : <small>{whenLabel(exp)}</small>}</time>
            <Link to={`/obra/${entry.work_id}`} className="mini"><Cover src={entry.cover} title={entry.title} /></Link>
            <div><p className="diary-title"><Link to={`/obra/${entry.work_id}`} className="strong">{entry.title}</Link><Score value={experienceScore(exp)} /></p>
              <p className="muted small"><KindMark kind={entry.work.kind} label={false} /> {[exp.season_number != null && `Temporada ${exp.season_number}`, again ? (entry.work.kind === "livro" ? "Releitura" : "De novo") : outcomeLabel(exp.outcome, entry.work.kind)].filter(Boolean).join(" · ")} · <button type="button" className="link small" onClick={() => setEdit({ entry, exp })}>Editar</button></p>
              <ExperienceBody exp={exp} /></div></li>;
        })}</ol></section>)}
        {rows.length > limit && <button type="button" className="btn ghost" onClick={() => setLimit(limit + 60)}>Mostrar mais</button>}</>}
      {edit && <RegisterSheet target={targetOf(edit.entry)} exp={edit.exp} onClose={() => setEdit(undefined)} />}
    </div>
  );
}
