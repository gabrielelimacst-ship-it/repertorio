import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Emoji, Head, Icon, Sheet, Tabs } from "../components/ui";
import { bookMode, type BookMode } from "../domain/bookmode";
import { KINDS } from "../domain/rules";
import type { Criterion, Kind } from "../domain/types";
import { save, useAction, useBookStars, useWholeLibrary } from "../lib/data";
import { cap, KIND, today } from "../lib/format";
import { goBack, hasPrevious } from "../lib/trail";
import { supabase } from "../lib/supabase";
import { useWorld } from "../lib/world";
import { BLOCK_EMOJI, BLOCKS, blocksOf, type Block } from "./Inicio";

const PARTS = {
  conta: ["Nome e aparência", "Como o app chama você e com que cara ele fica."],
  criterios: ["Critérios de avaliação", "O que pesa na sua nota."],
  inicio: ["Tela de início", "O que aparece e em que ordem."],
  dados: ["Seus dados", "O que é seu, você leva."],
  sobre: ["Sobre", "De onde vêm as capas e as fichas."],
} as const;
type Part = keyof typeof PARTS;

/** Um menu curto; cada assunto abre numa janela, com endereço próprio (voltar fecha). */
export function Perfil() {
  const { part } = useParams(), nav = useNavigate();
  const lib = useWholeLibrary(), world = useWorld(), [kind, setKind] = useState<Kind>(world ?? "filme"), [name, setName] = useState(lib.profile.display_name);
  const [theme, setTheme] = useState<string>(localStorage.getItem("tema") ?? "auto");
  const profile = useAction(save.profile), criterion = useAction(save.criterion), mode = useAction((m: BookMode) => save.bookMode(m, lib), "Pronto. Os outros critérios ficaram guardados.");
  useBookStars(kind === "livro");
  const blocks = blocksOf(lib.profile.settings);
  const setBlocks = (inicio: Block[]) => profile.run({ id: lib.profile.id, settings: { ...lib.profile.settings, inicio } });
  const move = (i: number, d: number) => { const b = [...blocks]; [b[i], b[i + d]] = [b[i + d], b[i]]; setBlocks(b); };
  const applyTheme = (t: string) => { setTheme(t); if (t === "auto") { localStorage.removeItem("tema"); delete document.documentElement.dataset.theme; } else { localStorage.setItem("tema", t); document.documentElement.dataset.theme = t; } };
  const criteria = lib.criteria.filter((c) => c.kind === kind), active = criteria.filter((c) => !c.archived), archived = criteria.filter((c) => c.archived);

  function exportAll() {
    const { byId: _, done: __, activities: ___, canReact: ____, ...data } = lib;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ exportado_em: new Date().toISOString(), ...data }, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `repertorio-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const screen = part && part in PARTS ? (part as Part) : undefined;
  const popup = screen && (
    <Sheet title={PARTS[screen][0]} onClose={() => { if (hasPrevious()) goBack(); else nav("/perfil", { replace: true }); }}>
      <p className="muted">{PARTS[screen][1]}</p>
      {screen === "conta" && <section className="block"><label className="field">Nome<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() !== lib.profile.display_name && profile.run({ id: lib.profile.id, display_name: name.trim() })} /></label>
        <div className="field"><span>Aparência</span><Tabs label="Aparência" value={theme} onChange={applyTheme} options={[["auto", "Do aparelho"], ["light", "Clara"], ["dark", "Escura"]]} /></div></section>}
      {screen === "criterios" && <section className="block"><p className="muted">Peso 2 vale o dobro na média. Mudanças valem para as próximas notas; as antigas ficam como foram dadas.</p>
        <Tabs label="Categoria" value={kind} onChange={setKind} options={KINDS.map((k) => [k, cap(KIND[k].many)])} />
        {kind === "livro" && <div className="field"><span>Como avaliar livros</span><Tabs label="Como avaliar livros" value={bookMode(lib.profile)} onChange={(m) => { if (!mode.busy && m !== bookMode(lib.profile)) mode.run(m); }} options={[["estrelas", "Estrelas, como no Ninho"], ["barras", "Barras de 0 a 10"]]} /><small className="muted">Cada jeito tem os próprios critérios. Trocar não muda as notas que você já deu.</small></div>}
        <ul className="criteria">{active.map((c) => <CriterionRow key={c.id} c={c} onSave={criterion.run} />)}</ul>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, n = String(new FormData(f).get("n")).trim(); if (n) criterion.run({ kind, name: n, position: Math.max(0, ...criteria.map((c) => c.position)) + 1 }).then(() => f.reset()); }}><input name="n" maxLength={60} placeholder="Novo critério" aria-label="Novo critério" /><button className="btn small ghost">Adicionar</button></form>
        {archived.length > 0 && <p className="muted small">Guardados: {archived.map((c) => <button type="button" key={c.id} className="chip" onClick={() => criterion.run({ id: c.id, archived: false })}>{c.name} +</button>)}</p>}
      </section>}
      {screen === "inicio" && <section className="block"><ul className="criteria">
        {blocks.map((b, i) => <li key={b}><span className="grow"><Emoji>{BLOCK_EMOJI[b]}</Emoji> {BLOCKS[b]}</span><button type="button" className="round" aria-label={`Subir ${BLOCKS[b]}`} disabled={!i || profile.busy} onClick={() => move(i, -1)}><Icon n="cima" /></button><button type="button" className="round" aria-label={`Descer ${BLOCKS[b]}`} disabled={i === blocks.length - 1 || profile.busy} onClick={() => move(i, 1)}><Icon n="baixo" /></button><button type="button" className="round" aria-label={`Esconder ${BLOCKS[b]}`} disabled={profile.busy} onClick={() => setBlocks(blocks.filter((x) => x !== b))}><Icon n="x" /></button></li>)}
      </ul><p>{(Object.keys(BLOCKS) as Block[]).filter((b) => !blocks.includes(b)).map((b) => <button type="button" key={b} className="chip" onClick={() => setBlocks([...blocks, b])}>{BLOCKS[b]} +</button>)}</p></section>}
      {screen === "dados" && <section className="block"><p className="muted">Um arquivo com toda a biblioteca, diário, notas, listas e metas. As fotos não vão junto.</p><button type="button" className="btn ghost" onClick={exportAll}>Baixar cópia</button></section>}
      {screen === "sobre" && <section className="block"><p className="muted small">Este produto usa a API do TMDB, mas não é endossado nem certificado pelo <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">TMDB</a>. Livros: <a href="https://books.google.com" target="_blank" rel="noreferrer">Google Books</a> e <a href="https://openlibrary.org" target="_blank" rel="noreferrer">Open Library</a>.</p></section>}
    </Sheet>
  );
  const item = (k: Part, now: string) => <li><Link to={`/perfil/${k}`}><span className="grow">{PARTS[k][0]}</span>{now && <small className="muted">{now}</small>}<Icon n="dir" /></Link></li>;

  return (
    <div className="page narrow">
      <Head title="Perfil" sub="O app do seu jeito." />
      <section className="block"><h2>Você</h2><ul className="menu">{item("conta", lib.profile.display_name)}{item("dados", "")}</ul></section>
      <section className="block"><h2>O app</h2><ul className="menu">{item("criterios", "")}{item("inicio", "")}{item("sobre", "")}</ul></section>
      <p className="after"><button type="button" className="btn ghost" onClick={() => supabase.auth.signOut()}>Sair</button></p>
      {popup}
    </div>
  );
}

function CriterionRow({ c, onSave }: { c: Criterion; onSave: (c: Partial<Criterion>) => void }) {
  const [name, setName] = useState(c.name), [weight, setWeight] = useState(String(c.weight));
  const commit = () => { const w = Number(weight.replace(",", ".")); if (!name.trim() || !(w > 0)) { setName(c.name); setWeight(String(c.weight)); } else if (name.trim() !== c.name || w !== c.weight) onSave({ id: c.id, name: name.trim(), weight: w }); };
  return <li><input className="grow" value={name} maxLength={60} aria-label="Nome do critério" onChange={(e) => setName(e.target.value)} onBlur={commit} /><label className="weight">peso <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} onBlur={commit} /></label><button type="button" className="round" aria-label={`Guardar ${c.name}`} title="Guardar: deixa de aparecer, sem mexer nas notas antigas" onClick={() => onSave({ id: c.id, archived: true })}><Icon n="x" /></button></li>;
}
