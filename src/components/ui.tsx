import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Entry, Kind } from "../domain/types";
import { byline, cap, KIND, score, todayLabel } from "../lib/format";
import { scribble } from "../lib/rabisco";
import { useWorld } from "../lib/world";
import { Art } from "./Art";

const PATHS = {  mais: "M12 5v14M5 12h14",  listas: "M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11", 
  x: "M6 6l12 12M18 6L6 18", coracao: "M12 20C5 15 3 12 3 8.500A4.500 4.500 0 0112 7a4.500 4.500 0 019 1.500C21 12 19 15 12 20z", esq: "M15 5l-7 7 7 7", dir: "M9 5l7 7-7 7",
  cima: "M5 15l7-7 7 7", baixo: "M5 9l7 7 7-7", foto: "M3 7h4l2-3h6l2 3h4v13H3zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z", grade: "M4 4h6v7H4zM14 4h6v7h-6zM4 14h6v6H4zM14 14h6v6h-6z",
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ n, fill }: { n: IconName; fill?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill={fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[n]} /></svg>
);

/** O mesmo topo em toda tela: o dia, o nome da tela e uma frase. "children" fica ao lado do título (o ano, por exemplo). */
export const Head = ({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) => (
  <header className="head"><p>{todayLabel()}</p><div><h1 className="page-title">{title}</h1>{children}</div><p>{sub}</p></header>
);

/** Filtro em formato de etiqueta. O select fica invisível por cima: o toque abre a lista do próprio aparelho, sem dar zoom. */
export function Pick({ label, value, options, onChange, any, disabled }: { label: string; value: string; options: [string, string][]; onChange: (v: string) => void; any?: string; disabled?: boolean }) {
  return (
    <label className={any != null && value ? "chip pick on" : "chip pick"}><span>{options.find(([v]) => v === value)?.[1] ?? any ?? label}</span><Icon n="baixo" />
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => { onChange(e.target.value); scribble(e.currentTarget.parentElement!); }}>{any != null && <option value="">{any === label ? "Tanto faz" : any}</option>}{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
}

/** Capa; quando não há imagem (ou ela falha), uma capa só com o título. */
export function Cover({ src, title }: { src?: string | null; title: string }) {
  const [failed, setFailed] = useState<string>();
  if (src && failed !== src) return <img className="cover" src={src} alt="" loading="lazy" onError={() => setFailed(src)} />;
  return <span className={"cover blank"} aria-hidden="true"><b>{title}</b></span>;
}

/** A cor da categoria só informa em "tudo junto"; dentro de um mundo tudo é da mesma categoria e a marca some. */
export function KindMark({ kind, label = true }: { kind: Kind; label?: boolean }) {
  const mixed = !useWorld();
  return mixed || label ? <span className="kind">{mixed && <i className={`dot k-${kind}`} />}{label && cap(KIND[kind].one)}</span> : null;
}
export const Score = ({ value }: { value: number | null }) => (value == null ? null : <span className="score" aria-label={`Nota ${score(value)}`}>{score(value)}</span>);

export const WorkCard = ({ entry, sub }: { entry: Entry; sub?: ReactNode }) => (
  <Link className="work" to={`/obra/${entry.work_id}`}>
    <Cover src={entry.cover} title={entry.title} />
    <span className="work-title">{entry.title}</span>
    <span className="muted small"><KindMark kind={entry.work.kind} label={false} /> {sub ?? (byline(entry.work) || cap(KIND[entry.work.kind].one))}</span><Score value={entry.score} />
  </Link>
);

export function Tabs<T extends string>({ options, value, onChange, label }: { options: [T, ReactNode][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  );
}

/** Janela no centro da tela, com o fundo desfocado. Esc, fundo e X fecham. */
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className={wide ? "sheet wide" : "sheet"} aria-label={title} onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onMouseDown={(e) => {
        // só fora do painel: a barra de rolagem dele também conta como "o próprio painel"
        const r = e.currentTarget.getBoundingClientRect();
        if (e.target === ref.current && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) onClose();
      }}>
      <div className="sheet-in">
        <header className="sheet-head"><h2>{title}</h2><button type="button" className="round" onClick={onClose} aria-label="Fechar"><Icon n="x" /></button></header>
        {children}
      </div>
    </dialog>
  );
}

/** Ação destrutiva em dois toques, sem janela do navegador. */
export function Confirm({ children, ask, onConfirm, busy }: { children: ReactNode; ask: string; onConfirm: () => void; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="link danger" onClick={() => setOpen(true)}>{children}</button>;
  return (
    <span className="confirm" role="alertdialog" aria-label={ask}>{ask}
      <button type="button" className="btn small danger" disabled={busy} onClick={onConfirm}>Sim, apagar</button>
      <button type="button" className="btn small ghost" autoFocus onClick={() => setOpen(false)}>Manter</button>
    </span>
  );
}

/** Com "draw", a natureza-morta do sofá: só para quando ainda não há nada, não para um filtro sem resultado. */
export const Empty = ({ title, children, draw }: { title: string; children?: ReactNode; draw?: boolean }) => <div className="empty">{draw && <Art n="sofa" />}<h3>{title}</h3>{children}</div>;

export function YearStepper({ year, onChange, min }: { year: number; onChange: (y: number) => void; min?: number }) {
  const max = new Date().getFullYear() + 1;
  return (
    <div className="stepper">
      <button type="button" className="round" aria-label="Ano anterior" disabled={min != null && year <= min} onClick={() => onChange(year - 1)}><Icon n="esq" /></button>
      <output>{year}</output>
      <button type="button" className="round" aria-label="Próximo ano" disabled={year >= max} onClick={() => onChange(year + 1)}><Icon n="dir" /></button>
    </div>
  );
}
