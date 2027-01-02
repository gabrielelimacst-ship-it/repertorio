import { REACTIONS, reactionFor } from "../domain/bookmode";
import type { Criterion } from "../domain/types";
import { score } from "../lib/format";

const WORTH = [1, 2, 3, 4, 5];

/** ★★★★☆ para mostrar; a nota vem de 0 a 10 */
export function Stars({ value }: { value: number }) {
  const n = Math.round(value / 2);
  return <span className="stars" role="img" aria-label={`${score(value / 2)} de 5 estrelas`}>{"★".repeat(n)}<span>{"★".repeat(5 - n)}</span></span>;
}

/** "Como foi a leitura?", do jeito do Ninho: estrelas por critério, análise e a reação no fim das contas. */
export function BookReview({ criteria, scores, average, analysis, reaction, canReact, onScore, onAnalysis, onReaction }: {
  criteria: Criterion[]; scores: Record<string, number>; average: number | null; analysis: string; reaction: string | null; canReact: boolean;
  onScore: (id: string, v: number | null) => void; onAnalysis: (v: string) => void; onReaction: (v: string | null) => void;
}) {
  const hint = reactionFor(average);
  return (
    <section className="review" aria-labelledby="como-foi">
      <h3 id="como-foi">Como foi a leitura?</h3>
      <ul>{criteria.map((c) => {
        const n = Math.round((scores[c.id] ?? 0) / 2);
        return (
          <li key={c.id} role="group" aria-label={c.name}><span>{c.name}{c.weight !== 1 && <small> peso {c.weight.toLocaleString("pt-BR")}</small>}</span>
            <span className="star-row">{WORTH.map((i) => <button type="button" key={i} className={i <= n ? "on" : ""} aria-label={i === 1 ? "1 estrela" : `${i} estrelas`} aria-pressed={i === n} onClick={() => onScore(c.id, i === n ? null : i * 2)}>★</button>)}</span></li>
        );
      })}</ul>
      <p className="review-total" aria-live="polite"><b>Nota geral</b>{average == null ? <span className="muted">–</span> : <b>{score(average / 2)} ★ <small>{score(average)} de 10</small></b>}</p>
      <label className="field">Análise<textarea rows={5} value={analysis} placeholder="O que esse livro despertou em você? Temas, personagens, trechos, o que funcionou e o que não…" onChange={(e) => onAnalysis(e.target.value)} /></label>
      <div className="field" role="group" aria-labelledby="fim-das-contas"><span id="fim-das-contas">No fim das contas…</span>
        {canReact && <div className="chips">{REACTIONS.map((r) => <button type="button" key={r} className="chip" aria-pressed={reaction === r} onClick={() => onReaction(reaction === r ? null : r)}>{r}</button>)}</div>}
        {canReact ? !reaction && hint && <small className="muted">Se não escolher, fica pelas estrelas: {hint}</small> : <small className="muted">{hint ? `Pelas estrelas: ${hint}. ` : ""}Para escolher a reação, falta executar o arquivo reacao.sql no Supabase.</small>}</div>
    </section>
  );
}
