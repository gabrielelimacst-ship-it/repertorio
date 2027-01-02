import { useDeferredValue, useEffect, useState } from "react";
import { experienceScore } from "../domain/rules";
import type { Entry, Experience } from "../domain/types";
import { drawCard, excerpt, fileName, loadCover, starsOf, type Card, type CardFormat } from "../lib/card";
import { score } from "../lib/format";
import { Sheet, Tabs } from "./ui";

const by = ({ work: w }: Entry, season: number | null) =>
  [season != null && `Temporada ${season}`, (w.kind === "livro" ? w.authors : w.kind === "filme" ? w.directors : w.creators).slice(0, 2).join(" e "), w.year].filter(Boolean).join(", ");
const phone = () => matchMedia("(pointer: coarse)").matches;

/** Do registro para o Instagram: escolher o cartão, acertar a frase e mandar. Nada aqui é salvo nem publicado pelo app. */
export function ShareSheet({ entry, exp, onClose }: { entry: Entry; exp: Experience; onClose: () => void }) {
  const dropped = exp.outcome === "abandonada", value = experienceScore(exp), stars = dropped ? null : starsOf(value);
  const [format, setFormat] = useState<CardFormat>(dropped ? "larguei" : "letras");
  const [text, setText] = useState(() => excerpt(exp.comments || exp.impressions || "")), said = useDeferredValue(text);
  const [cover, setCover] = useState<HTMLImageElement | null>();
  const [made, setMade] = useState<{ file: File; url: string; format: CardFormat }>(), [error, setError] = useState("");
  const title = entry.title, line = by(entry, exp.season_number), kind = entry.work.kind;

  useEffect(() => {
    if (format !== "capa" || cover !== undefined || !entry.cover) return;
    let alive = true;
    loadCover(entry.cover).then((c) => { if (alive) setCover(c); });
    return () => { alive = false; };
  }, [format, cover, entry.cover]);

  const waiting = format === "capa" && cover === undefined;
  useEffect(() => {
    if (waiting) return;
    let alive = true;
    const card: Card = { kind, title, by: line, stars, text: said };
    drawCard(format, card, cover ?? null).then((blob) => {
      if (!alive) return;
      setError(""); setMade({ format, file: new File([blob], fileName(title, format), { type: "image/png" }), url: URL.createObjectURL(blob) });
    }).catch(() => { if (alive) setError("Não deu para montar a imagem. Confira a internet e tente de novo."); });
    return () => { alive = false; };
  }, [format, said, cover, waiting, title, line, kind, stars]);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);

  const ready = made && !waiting && said === text && made.format === format;
  const canSend = !!made && phone() && !!navigator.canShare?.({ files: [made.file] });
  // só o arquivo: com texto junto, o Instagram some da lista do iPhone
  const send = () => navigator.share({ files: [made!.file] }).catch((e: Error) => { if (e.name !== "AbortError") setError("O celular não abriu a lista de apps. Use “Salvar” e poste pela galeria."); });

  return (
    <Sheet title="Mostrar para quem?" onClose={onClose}>
      {!dropped && <Tabs label="Cartão" value={format} onChange={setFormat} options={[["letras", "Só letras"], ...(entry.cover ? [["capa", "Com capa"] as [CardFormat, string]] : []), ["post", "Post"]]} />}
      <div className="card-stage" aria-busy={!ready}>{made ? <img src={made.url} alt={`Cartão de ${title}`} /> : <p className="muted">Montando…</p>}</div>
      {error && <p className="note bad" role="alert">{error}</p>}
      {format === "capa" && cover === null && <p className="muted small">Esta capa não pode ser copiada para a imagem, então o título ficou no lugar.</p>}
      {stars != null && value !== stars * 2 && <p className="muted small">No cartão a nota vai de 1 a 5: o seu {score(value!)} de 10 aparece como {stars}.</p>}
      {format !== "capa" && <label className="field full card-text">Sua frase no cartão<textarea rows={3} maxLength={280} value={text} placeholder="opcional" onChange={(e) => setText(e.target.value)} /><small className="muted">Muda só a imagem, não o seu registro.</small></label>}
      <footer className="sheet-foot share-foot">
        {made && <a className={canSend ? "btn ghost" : "btn"} href={made.url} download={made.file.name} aria-disabled={!ready || undefined} onClick={(e) => { if (!ready) e.preventDefault(); }}>{canSend ? "Salvar" : "Salvar imagem"}</a>}
        {canSend && <button type="button" className="btn" disabled={!ready} onClick={send}>Mandar para o Instagram</button>}
      </footer>
    </Sheet>
  );
}
