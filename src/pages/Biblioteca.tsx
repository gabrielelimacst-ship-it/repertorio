import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Art } from "../components/Art";
import { Cover, Empty, Head, Icon, KindMark, Pick, Score, Tabs, WorkCard } from "../components/ui";
import { experienceDate, KINDS, matches, people } from "../domain/rules";
import type { Entry, Kind, Status } from "../domain/types";
import { useLibrary } from "../lib/data";
import { byline, cap, KIND, plural, statusLabel, STATUSES, whenLabel, WORLD } from "../lib/format";

import { useWorld } from "../lib/world";

const SORTS: Record<string, [string, (a: Entry, b: Entry) => number]> = {
  recentes: ["Adicionadas por último", (a, b) => b.added_at.localeCompare(a.added_at)],
  consumo: ["Vistas ou lidas por último", (a, b) => lastDate(b).localeCompare(lastDate(a))],
  nota: ["Maior nota", (a, b) => (b.score ?? -1) - (a.score ?? -1)],
  titulo: ["Título", (a, b) => a.title.localeCompare(b.title, "pt-BR")],
  ano: ["Ano da obra", (a, b) => (b.work.year ?? -9999) - (a.work.year ?? -9999)],
};
const lastDate = (e: Entry) => e.experiences.map(experienceDate).filter(Boolean).pop() ?? "";
const values = (es: Entry[], f: (e: Entry) => string[]) => [...new Set(es.flatMap(f))].sort((a, b) => a.localeCompare(b, "pt-BR"));

export function Biblioteca() {
  const { entries } = useLibrary(), world = useWorld();
  const [p, setP] = useSearchParams(); // os filtros moram no endereço: voltar de uma obra não os perde
  const get = (k: string) => p.get(k) ?? "";
  const set = (k: string, v: string) => setP((q) => { if (v) q.set(k, v); else q.delete(k); return q; }, { replace: true });
  const [limit, setLimit] = useState(120);
  const kind: Kind | "" = world ?? (get("tipo") as Kind | ""), list = get("ver") === "lista";
  const base = useMemo(() => entries.filter((e) => !kind || e.work.kind === kind), [entries, kind]);
  const shown = useMemo(() => {
    const g = (k: string) => p.get(k) ?? "";
    return base.filter((e) =>
      (!g("status") || e.status === (g("status") as Status)) && (!g("genero") || e.genres.includes(g("genero"))) && (!g("tag") || e.tags.some((t) => t.name === g("tag"))) &&
      (!g("pessoa") || people(e).includes(g("pessoa"))) && (!g("nota") || (e.score ?? -1) >= Number(g("nota"))) && (!g("quando") || e.experiences.some((x) => experienceDate(x)?.startsWith(g("quando")))) &&
      (!g("fav") || e.is_favorite) && (!g("q") || matches([e.title, e.work.title, e.work.original_title, ...people(e), ...e.work.cast_members], g("q"))),
    ).sort((SORTS[g("ordem")] ?? SORTS.recentes)[1]);
  }, [base, p]);
  const filters = ["status", "genero", "tag", "pessoa", "nota", "quando", "fav"].filter(get);
  const clear = () => setP((q) => { filters.forEach((f) => q.delete(f)); q.delete("q"); return q; });
  const pick = (k: string, label: string, options: [string, string][]) => options.length > 0 && <Pick label={label} any={label} value={get(k)} onChange={(v) => set(k, v)} options={options} />;
  const same = (v: string[]): [string, string][] => v.map((x) => [x, x]);

  if (!entries.length) return <div className="page"><Head title={world ? WORLD[world].library : "Biblioteca"} sub="Tudo que você guardou, até o que largou." /><Empty draw title={`Nada por aqui. ${world === "livro" ? "Nem um livrinho?" : world === "serie" ? "Nem uma série?" : "Nem um filminho?"}`}><p>{world === "livro" ? "Guarde o último que você leu." : world === "serie" ? "Guarde a última que você viu." : "Guarde o último que você viu."} Só o título já basta.</p><Link className="btn" to="/buscar">{world === "serie" ? "Buscar a primeira" : "Buscar o primeiro"}</Link></Empty></div>;
  return (
    <div className="page">
      <Head title={world ? WORLD[world].library : "Biblioteca"} sub="Tudo que você guardou, até o que largou." />
      <div className="toolbar">
        {!world && <Tabs label="Categoria" value={kind || "tudo"} onChange={(v) => setP((q) => { if (v === "tudo") q.delete("tipo"); else q.set("tipo", v); q.delete("pessoa"); q.delete("genero"); return q; }, { replace: true })}
          options={[["tudo", "Tudo"], ...KINDS.map((k): [string, React.ReactNode] => [k, cap(KIND[k].many)])]} />}
        <div className="search-bar small"><Art n="buscar" /><input type="search" value={get("q")} onChange={(e) => set("q", e.target.value)} placeholder="Título ou pessoa" aria-label="Procurar na biblioteca" /></div>
        <button type="button" className="round" aria-label={list ? "Ver em grade" : "Ver em lista"} onClick={() => set("ver", list ? "" : "lista")}><Icon n={list ? "grade" : "listas"} /></button>
      </div>
      <div className="filters" role="group" aria-label="Filtros">
        {filters.length > 0 && <button type="button" className="chip clear" onClick={clear}>Limpar <Icon n="x" /></button>}
        <Pick label="Ordenar" value={get("ordem") || "recentes"} onChange={(v) => set("ordem", v)} options={Object.entries(SORTS).map(([k, [l]]) => [k, l])} />
        {pick("status", "Status", STATUSES.map((s) => [s, statusLabel(s, kind || "filme")]))}{pick("genero", "Gênero", same(values(base, (e) => e.genres)))}
        {pick("nota", "Nota", [9, 8, 7, 6, 5].map((n) => [String(n), `Nota ${n} ou mais`]))}{pick("quando", kind === "livro" ? "Ano da leitura" : "Ano em que vi", same(values(base, (e) => e.experiences.flatMap((x) => experienceDate(x)?.slice(0, 4) ?? [])).reverse()))}
        {pick("pessoa", kind === "livro" ? "Autoria" : kind === "filme" ? "Direção" : kind === "serie" ? "Criação" : "Pessoas", same(values(base, people)))}{pick("tag", "Tag", same(values(base, (e) => e.tags.map((t) => t.name))))}
        <button type="button" className="chip" aria-pressed={!!get("fav")} onClick={() => set("fav", get("fav") ? "" : "1")}>🤩 Favoritos</button>
      </div>
      <p className="muted small" role="status">{plural(shown.length, "obra", "obras")}</p>
      {!shown.length && <Empty title="Nada com esses filtros"><button type="button" className="btn small ghost" onClick={clear}>Limpar filtros</button></Empty>}
      {list ? <ul className="table-list">{shown.slice(0, limit).map((e) => <li key={e.work_id}><Link to={`/obra/${e.work_id}`}><Cover src={e.cover} title={e.title} /><span className="grow"><b>{e.title}</b><small className="muted">{byline(e.work)}</small></span><KindMark kind={e.work.kind} /><span className="muted small hide-s">{statusLabel(e.status, e.work.kind)}</span><span className="muted small hide-s">{lastDate(e) && whenLabel(e.experiences.findLast(experienceDate)!)}</span><Score value={e.score} /></Link></li>)}</ul>
        : <div className="grid">{shown.slice(0, limit).map((e) => <WorkCard key={e.work_id} entry={e} />)}</div>}
      {shown.length > limit && <button type="button" className="btn ghost" onClick={() => setLimit(limit + 120)}>Mostrar mais</button>}
    </div>
  );
}
