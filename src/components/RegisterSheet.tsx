import { useEffect, useRef, useState } from "react";
import { bookMode } from "../domain/bookmode";
import { currentRating, endOfPeriod, experienceDate, isFinished, precisionOf, PRECISION_MARK, statusAfter, timeOf, weightedScore, type Precision } from "../domain/rules";
import type { Entry, Experience, Kind, Outcome, Season, Status } from "../domain/types";
import { removePhotos, save, uploadPhoto, useAction, useBookStars, usePhotoUrls, useWholeLibrary, type RatingInput } from "../lib/data";
import { MONTH_NAMES, outcomeLabel, score, statusLabel, STATUSES, today } from "../lib/format";
import { BookReview } from "./BookReview";
import { Art } from "./Art";
import { Confirm, Icon, Sheet, Tabs } from "./ui";

export interface Target { work_id: string; title: string; kind: Kind; seasons: Season[]; entry?: Entry }

const MOODS = ["Leveza", "Emoção", "Reflexão", "Animação", "Tensão", "Melancolia", "Cansaço", "Paz"];

function ScoreSlider({ id, label, value, onChange, hint }: { id: string; label: string; value: number | null; onChange: (v: number | null) => void; hint?: string }) {
  const input = useRef<HTMLInputElement>(null), change = useRef(onChange);
  useEffect(() => { change.current = onChange; });
  // Com o dedo, a barra cuida do gesto inteiro: senão o celular pode entendê-lo como rolagem e levar o painel junto.
  // Mouse e teclado continuam com o comportamento do navegador.
  useEffect(() => {
    const el = input.current!;
    let x = 0, y = 0, mode: "espera" | "nota" | null = null;
    const rate = (clientX: number) => {
      const r = el.getBoundingClientRect(), thumb = 16;
      const at = Math.min(1, Math.max(0, (clientX - r.left - thumb / 2) / (r.width - thumb)));
      change.current(Math.round(at * 100) / 10);
    };
    const start = (e: TouchEvent) => { e.preventDefault(); mode = e.touches.length === 1 ? "espera" : null; x = e.touches[0].clientX; y = e.touches[0].clientY; };
    const move = (e: TouchEvent) => {
      e.preventDefault();
      if (!mode) return;
      const t = e.touches[0];
      // só vira nota quando o dedo anda de lado; passar reto na vertical não avalia sem querer
      if (mode === "espera" && Math.abs(t.clientX - x) > 6) mode = "nota";
      if (mode === "nota") rate(t.clientX);
    };
    const end = (e: TouchEvent) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      if (mode === "espera" && Math.abs(t.clientY - y) < 10) rate(t.clientX); // toque simples
      mode = null;
    };
    const cancel = () => { mode = null; };
    const active = { passive: false };
    el.addEventListener("touchstart", start, active); el.addEventListener("touchmove", move, active); el.addEventListener("touchend", end, active); el.addEventListener("touchcancel", cancel);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", cancel); };
  }, []);
  return (
    <div className={value == null ? "slider unset" : "slider"}>
      <label htmlFor={id}>{label}{hint && <small>{hint}</small>}</label>
      <input ref={input} id={id} type="range" min="0" max="10" step="0.1" value={value ?? 5} aria-valuetext={value == null ? "não avaliado" : score(value)}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={(e) => e.pointerType !== "touch" && value == null && onChange(Number(e.currentTarget.value))}
        onKeyDown={(e) => { if (value == null && (e.key === " " || e.key === "Enter")) { e.preventDefault(); onChange(5); } }} />
      <output>{value == null ? "–" : score(value)}</output>
      <button type="button" className="round tiny" aria-label={`Limpar ${label}`} disabled={value == null} onClick={() => onChange(null)}><Icon n="x" /></button>
    </div>
  );
}

/** Registro rápido: só a obra é obrigatória. Serve para criar e para editar uma experiência. */
export function RegisterSheet({ target, exp, season, finish, onClose }: { target: Target; exp?: Experience; season?: number; finish?: boolean; onClose: (saved?: boolean) => void }) {
  const lib = useWholeLibrary();
  const { kind, entry } = target;
  const old = exp && currentRating(exp);
  const [outcome, setOutcome] = useState<Outcome>(finish ? "concluida" : exp?.outcome ?? "concluida");
  const [scope, setScope] = useState<string>(String(exp ? exp.season_number ?? "" : season ?? ""));
  const [when, setWhen] = useState(finish ? today() : exp ? experienceDate(exp) ?? "" : today());
  const known = exp && !finish ? experienceDate(exp) : null;
  const [prec, setPrec] = useState<Precision | "nao">(exp && !finish ? (known ? precisionOf(exp) : "nao") : "dia");
  const [year, setYear] = useState(known?.slice(0, 4) ?? ""), [month, setMonth] = useState(known && precisionOf(exp!) !== "ano" ? String(Number(known.slice(5, 7))) : "");
  const [started, setStarted] = useState(exp?.outcome === "em_andamento" && !finish ? "" : exp?.started_on ?? "");
  const [f, setF] = useState({
    at_time: exp ? timeOf(exp) : "", company: exp?.company ?? "", place: exp?.place ?? "", platform: exp?.platform ?? "", mood: exp?.mood ?? "",
    impressions: exp?.impressions ?? "", comments: exp?.comments ?? "", quotes: exp?.quotes.join("\n") ?? "",
  });
  const [scores, setScores] = useState<Record<string, number>>(() => Object.fromEntries(old?.rating_scores.map((s) => [s.criterion_id, s.score]) ?? []));
  const [manual, setManual] = useState<number | null>(old?.manual_score ?? null);
  const [reaction, setReaction] = useState<string | null>(exp?.reaction ?? null);
  const [rated, setRated] = useState(false);
  const [tags, setTags] = useState("");
  const [photos, setPhotos] = useState(exp?.photos ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<Status>();
  const urls = usePhotoUrls(photos).data ?? [];

  const criteria = lib.criteria.filter((c) => c.kind === kind && (!c.archived || c.id in scores));
  const average = weightedScore(criteria.map((c) => ({ weight: c.weight, score: scores[c.id] })));
  const final = manual ?? average;
  const seasonNumber = kind === "serie" && scope ? Number(scope) : null;
  const finishedBefore = entry?.experiences.some((e) => e.id !== exp?.id && isFinished(e)) ?? false;
  const suggested = statusAfter(outcome, seasonNumber, entry?.status, finishedBefore);
  const read = kind === "livro";
  const stars = read && bookMode(lib.profile) === "estrelas";
  // como no Ninho: avalia-se o livro depois de terminar (ou largar), não no meio
  // "estou lendo" só guarda o dia em que começou
  const how = outcome === "em_andamento" && (prec === "mes" || prec === "ano") ? "dia" : prec;
  const date = how === "nao" ? null : how === "dia" ? when || null : year && (how === "ano" || month) ? endOfPeriod(Number(year), how === "mes" ? Number(month) : null, today()) : null;
  const thisYear = Number(today().slice(0, 4));
  const review = stars && (outcome !== "em_andamento" || Object.keys(scores).length > 0);
  const rate = (id: string, v: number | null) => { setRated(true); setScores(({ [id]: _, ...rest }) => (v == null ? rest : { ...rest, [id]: v })); };
  const preparing = useBookStars(read);
  const toStars = useAction(() => save.bookMode("estrelas", lib), "Livros agora são avaliados com estrelas.");

  const { run, busy } = useAction(async () => {
    const uploaded: string[] = [];
    try {
      for (const file of files) uploaded.push(await uploadPhoto(file));
      const text = (s: string) => s.trim() || null;
      const row = {
        season_number: seasonNumber, outcome, started_on: outcome === "em_andamento" ? date : started || null, finished_on: outcome === "em_andamento" ? null : date,
        at_time: how === "mes" || how === "ano" ? PRECISION_MARK[how] : f.at_time || null, company: text(f.company), place: text(f.place), platform: text(f.platform), mood: text(f.mood),
        impressions: text(f.impressions), comments: text(f.comments), quotes: f.quotes.split("\n").map((q) => q.trim()).filter(Boolean), photos: [...photos, ...uploaded],
        // só vai quando há o que gravar
        ...(reaction !== (exp?.reaction ?? null) ? { reaction } : {}),
      };
      const rating: RatingInput = { scores, manual };
      const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
      if (exp) {
        // editar um registro antigo não muda o status atual, a não ser que o resultado dele tenha mudado
        const next = status ?? (outcome !== exp.outcome ? suggested : entry!.status);
        await save.updateExperience(exp, next, row, rated && final != null ? rating : null);
        for (const t of tagList) await save.tag(target.work_id, t);
        const gone = exp.photos.filter((p) => !photos.includes(p));
        if (gone.length) await removePhotos(gone);
      } else await save.register(target.work_id, status ?? suggested, row, rating, tagList);
      return true;
    } catch (e) {
      if (uploaded.length) await removePhotos(uploaded);
      throw e;
    }
  }, exp ? "Registro atualizado." : outcome === "abandonada" ? "Larguei. Acontece." : "Está no seu diário.");
  const remove = useAction(async () => { await save.removeExperience(exp!); return true; }, "Registro apagado.");

  const field = (k: keyof typeof f, label: string, props: object = {}) => (
    <label className="field">{label}<input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></label>
  );
  const area = (k: keyof typeof f, label: string, rows = 3) => (
    <label className="field full">{label}<textarea rows={rows} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  );

  return (
    <Sheet title={target.title} onClose={() => onClose()}>
      <form onSubmit={async (e) => { e.preventDefault(); if (await run()) onClose(true); }}>
        <div className="picks"><Tabs label="Como foi" value={outcome} onChange={setOutcome} options={([["concluida", kind], ["em_andamento", "meio"], ["abandonada", "larguei"]] as const).map(([o, art]) => [o, <><Art n={art} />{outcomeLabel(o, kind)}</>])} /></div>
        <div className="fields">
          {kind === "serie" && (
            <label className="field">O que você viu
              <select value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="">A série inteira</option>
                {(target.seasons.length ? target.seasons.map((s) => s.number) : Array.from({ length: 20 }, (_, i) => i + 1)).map((n) => <option key={n} value={n}>Temporada {n}</option>)}
              </select>
            </label>
          )}
          <div className="field full when"><span id="quando">{outcome === "em_andamento" ? "Comecei em" : outcome === "abandonada" ? "Larguei em" : kind === "filme" ? "Assisti em" : "Terminei em"}</span>
            <Tabs label="O que você lembra da data" value={how} onChange={setPrec} options={outcome === "em_andamento" ? [["dia", "Dia"], ["nao", "Não lembro"]] : [["dia", "Dia"], ["mes", "Mês"], ["ano", "Só o ano"], ["nao", "Não lembro"]]} />
            {how === "dia" && <input type="date" required aria-labelledby="quando" value={when} max={today()} onChange={(e) => setWhen(e.target.value)} />}
            {(how === "mes" || how === "ano") && <div className="when-row">
              {how === "mes" && <select required aria-label="Mês" value={month} onChange={(e) => setMonth(e.target.value)}><option value="">Mês</option>{MONTH_NAMES.map((m, i) => <option key={m} value={i + 1} disabled={Number(year) === thisYear && i + 1 > Number(today().slice(5, 7))}>{m}</option>)}</select>}
              <select required aria-label="Ano" value={year} onChange={(e) => { setYear(e.target.value); if (Number(e.target.value) === thisYear && Number(month) > Number(today().slice(5, 7))) setMonth(""); }}><option value="">Ano</option>{Array.from({ length: 100 }, (_, i) => thisYear - i).map((y) => <option key={y}>{y}</option>)}</select></div>}
            {how === "nao" && <small className="muted">Fica no seu diário como “sem data” e não conta em nenhum ano.</small>}
          </div>
        </div>

        {review && preparing && <p className="muted">Preparando as estrelas…</p>}
        {review && !preparing && <BookReview canReact={lib.canReact} criteria={criteria} scores={scores} average={average} analysis={f.comments} reaction={reaction} onScore={rate} onAnalysis={(comments) => setF({ ...f, comments })} onReaction={setReaction} />}
        {(!stars || manual != null) && <ScoreSlider id="nota-geral" label="Nota" value={manual ?? null} onChange={(v) => { setManual(v); setRated(true); }}
          hint={manual == null ? (average == null ? "opcional" : `média dos critérios: ${score(average)}`) : average == null ? undefined : `vale mais que a média (${score(average)})`} />}
        {!stars && <details className="more" open={Object.keys(scores).length > 0 || undefined}>
          <summary>Avaliar por critérios</summary>
          {criteria.map((c) => (
            <ScoreSlider key={c.id} id={`c-${c.id}`} label={c.name} hint={c.weight !== 1 ? `peso ${c.weight.toLocaleString("pt-BR")}` : undefined} value={scores[c.id] ?? null}
              onChange={(v) => rate(c.id, v)} />
          ))}
          <p className="muted small">O que você não avaliar fica fora da média. Critérios e pesos se ajustam no Perfil.</p>
          {read && <button type="button" className="link small" disabled={toStars.busy} onClick={() => toStars.run()}>Avaliar livros com estrelas, como no Ninho</button>}
        </details>}

        <details className="more">
          <summary>Guardar mais detalhes</summary>
          <div className="fields">
            {area("impressions", "Primeiras impressões", 2)}
            {!review && area("comments", "O que ficou na sua cabeça?")}
            {area("quotes", "Frases ou trechos favoritos, um por linha", 2)}
            <div className="field full"><label htmlFor="humor">Como você estava</label>
              <div className="chips">{MOODS.map((m) => <button type="button" key={m} className="chip" aria-pressed={f.mood === m} onClick={() => setF({ ...f, mood: f.mood === m ? "" : m })}>{m}</button>)}</div>
              <input id="humor" value={f.mood} placeholder="ou escreva do seu jeito" onChange={(e) => setF({ ...f, mood: e.target.value })} />
            </div>
            {field("company", "Com quem")}{field("place", "Onde")}{field("platform", read ? "Formato" : "Plataforma", { placeholder: read ? "papel, Kindle, áudio…" : "cinema, streaming…" })}
            {(how === "dia" || how === "nao") && field("at_time", "Horário", { type: "time" })}
            {outcome !== "em_andamento" && <label className="field">Comecei em<input type="date" value={started} max={date ?? today()} onChange={(e) => setStarted(e.target.value)} /></label>}
            <label className="field">Tags novas<input value={tags} list="tags" placeholder="separe por vírgula" onChange={(e) => setTags(e.target.value)} /></label>
            <datalist id="tags">{lib.tags.map((t) => <option key={t.id} value={t.name} />)}</datalist>
            <label className="field">Status da obra
              <select value={status ?? (exp && outcome === exp.outcome ? entry!.status : suggested)} onChange={(e) => setStatus(e.target.value as Status)}>{STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, kind)}</option>)}</select>
            </label>
            <div className="field full"><span>Fotos</span>
              <div className="photos">
                {photos.map((p, i) => <button type="button" key={p} className="photo" aria-label="Tirar foto do registro" onClick={() => setPhotos(photos.filter((x) => x !== p))}><img src={urls[i]} alt="" /><Icon n="x" /></button>)}
                {files.map((file, i) => <button type="button" key={i} className="photo" aria-label={`Tirar ${file.name}`} onClick={() => setFiles(files.filter((x) => x !== file))}><span>{file.name}</span><Icon n="x" /></button>)}
                <label className="photo add"><Icon n="foto" /><input type="file" accept="image/*" multiple aria-label="Adicionar fotos" onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])]); e.target.value = ""; }} /></label>
              </div>
            </div>
          </div>
        </details>

        <footer className="sheet-foot">
          {exp && <Confirm ask="Apagar este registro e as notas dele?" busy={remove.busy} onConfirm={async () => { if (await remove.run()) onClose(); }}>Apagar registro</Confirm>}
          <button className="btn" disabled={busy}>{busy ? "Salvando…" : exp ? "Salvar" : "Registrar"}{final != null && !busy ? ` com nota ${score(final)}` : ""}</button>
        </footer>
      </form>
    </Sheet>
  );
}
