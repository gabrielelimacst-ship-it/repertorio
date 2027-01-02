import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { already, parseNinho, sameBook, type NinhoBook } from "../domain/ninho";
import { importWork, searchCatalog, type Hit } from "../lib/catalog";
import { save, useBookStars, useWholeLibrary, type Library } from "../lib/data";
import { plural, shortDate, statusLabel } from "../lib/format";
import { Stars } from "./BookReview";
import { Cover, Sheet } from "./ui";

interface Row { book: NinhoBook; on: boolean; hits?: Hit[]; pick: number; noSearch?: string; state?: "ok" | "erro"; why?: string }

/** Grava um livro: obra, status, leitura, estrelas, reação e análise. */
async function bring(b: NinhoBook, hit: Hit | undefined, lib: Library) {
  const ids = lib.profile.settings.livros?.criterios.estrelas ?? [];
  const scores = Object.fromEntries(b.stars.flatMap((n, i) => (n && ids[i] ? [[ids[i], n * 2]] : [])));
  if (b.stars.filter(Boolean).length !== Object.keys(scores).length) throw new Error("Os critérios de estrelas não foram encontrados.");
  const { entry } = already(b, lib.entries);
  const manual = !entry && !hit;
  const work = entry?.work_id ?? (hit ? await importWork(hit) : await save.manualWork({ kind: "livro", title: b.title, authors: b.authors, genres: b.genres, pages: b.pages }));
  try {
    if (b.status === "quero") await save.ensure(work, "quero");
    else await save.register(work, b.status, { outcome: b.status === "consumindo" ? "em_andamento" : "concluida", started_on: b.started, finished_on: b.finished, comments: b.analysis, reaction: b.reaction }, { scores, manual: null }, b.again ? ["releitura"] : []);
  } catch (e) {
    if (manual) await save.dropManual(work).catch(() => {}); // não deixa obra solta se a leitura não entrou
    throw e;
  }
  // os gêneros que a pessoa escolheu valem mais que os do catálogo
  if (hit && b.genres.length) await save.userWork(work, { custom_genres: b.genres }).catch(() => {});
}

export function NinhoImport({ onClose }: { onClose: () => void }) {
  const lib = useWholeLibrary(), client = useQueryClient(), preparing = useBookStars(true);
  const [text, setText] = useState(""), [rows, setRows] = useState<Row[]>(), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const books = useMemo(() => (text.trim() ? parseNinho(text) : null), [text]);
  const patch = (i: number, p: Partial<Row>) => alive.current && setRows((rs) => rs?.map((r, j) => (j === i ? { ...r, ...p } : r)));

  async function find(book: NinhoBook, i: number) {
    patch(i, { hits: undefined, noSearch: undefined });
    try { patch(i, { hits: sameBook(book, (await searchCatalog("livro", [book.title, book.authors[0]].filter(Boolean).join(" "))).results).slice(0, 4) }); }
    catch (e) { patch(i, { hits: [], noSearch: (e as Error).message }); }
  }

  async function review() {
    const list: Row[] = books!.map((book) => ({ book, on: !already(book, lib.entries).skip, pick: 0 }));
    setRows(list);
    // procura capas de poucos em poucos, para não estourar o limite do catálogo
    const queue = list.map((r, i) => [r, i] as const).filter(([r]) => !already(r.book, lib.entries).entry);
    await Promise.all(Array.from({ length: 3 }, async () => {
      for (let next = queue.shift(); next && alive.current; next = queue.shift()) {
        await find(next[0].book, next[1]);
      }
    }));
  }

  async function go() {
    setBusy(true);
    // um de cada vez: se algo falhar, os outros continuam e dá para repetir só o que faltou
    for (const [i, r] of rows!.entries()) {
      if (!r.on || r.state === "ok") continue;
      try { await bring(r.book, r.hits?.[r.pick], lib); patch(i, { state: "ok" }); } catch (e) { patch(i, { state: "erro", why: (e as Error).message }); }
    }
    await client.invalidateQueries({ queryKey: ["biblioteca"] });
    if (alive.current) { setBusy(false); setDone(true); }
  }

  const chosen = rows?.filter((r) => r.on && r.state !== "ok") ?? [], failed = rows?.filter((r) => r.state === "erro").length ?? 0, ok = rows?.filter((r) => r.state === "ok").length ?? 0;
  const searching = rows?.some((r) => r.on && !r.hits && !already(r.book, lib.entries).entry) ?? false;
  const needsSql = !lib.canReact && chosen.some((r) => r.book.reaction);

  return (
    <Sheet title="Livros do Ninho" onClose={() => { if (!busy) onClose(); }}>
      {!rows ? <>
        <p>Cole aqui o que você copiou do Ninho. Nada é gravado agora: primeiro você confere a lista.</p>
        <label className="field">Livros copiados<textarea rows={6} value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} /></label>
        {text.trim() && (books ? <p role="status">{plural(books.length, "livro encontrado", "livros encontrados")}.</p> : <p className="note bad" role="alert">Não achei livros do Ninho nesse texto. Confira se copiou o resultado inteiro, que começa com um colchete: [</p>)}
        <footer className="sheet-foot"><button type="button" className="btn" disabled={!books?.length || preparing} onClick={review}>Conferir</button></footer>
      </> : <>
        {done ? <p className="note" role="status">{ok ? `${plural(ok, "livro está", "livros estão")} no Repertório.` : "Nenhum livro entrou."}{failed > 0 && ` ${plural(failed, "não entrou", "não entraram")}: o motivo está em cada um, e dá para tentar de novo.`}</p>
          : <p>Desmarque o que não quiser trazer. Se a capa não for da sua edição, escolha outra ou fique sem capa.</p>}
        <ul className="bring">{rows.map((r, i) => {
          const b = r.book, has = already(b, lib.entries), hit = r.hits?.[r.pick], rated = b.stars.filter((n) => n != null) as number[];
          const when = b.finished ? `terminou em ${shortDate(b.finished)} de ${b.finished.slice(0, 4)}` : b.started ? `começou em ${shortDate(b.started)} de ${b.started.slice(0, 4)}` : "";
          return (
            <li key={b.key} className={r.on ? "" : "off"}>
              <input type="checkbox" checked={r.on} disabled={busy || r.state === "ok"} aria-label={`Trazer ${b.title}`} onChange={(e) => patch(i, { on: e.target.checked })} />
              <Cover src={has.entry?.cover ?? hit?.cover_url} title={b.title} kind="livro" />
              <div><b>{b.title}</b><span className="muted small">{[b.authors.join(", "), statusLabel(b.status, "livro"), when, b.again && "releitura"].filter(Boolean).join(" · ")}</span>
                {(rated.length > 0 || b.reaction) && <span className="small">{rated.length > 0 && <Stars value={(rated.reduce((a, x) => a + x, 0) / rated.length) * 2} />} {b.reaction}</span>}
                {b.analysis && <span className="muted small clip">{b.analysis}</span>}
                {r.state === "ok" ? <span className="small">✓ Trazido</span> : r.state === "erro" ? <span className="small danger" role="alert">{r.why}</span>
                  : has.entry ? <span className="small">{has.skip ? "Já está no Repertório. Marque só se for outra leitura." : "Já está na biblioteca: a leitura entra nele."}</span>
                  : !r.hits ? <span className="muted small">Procurando a capa…</span>
                  : r.noSearch ? <span className="small">A busca da capa falhou: {r.noSearch} <button type="button" className="link small" disabled={busy} onClick={() => find(b, i)}>Procurar de novo</button></span>
                  : r.hits.length === 0 ? <span className="muted small">Sem capa no catálogo. Entra com os seus dados.</span>
                  : <select aria-label={`Edição de ${b.title}`} value={r.pick} disabled={busy} onChange={(e) => patch(i, { pick: Number(e.target.value) })}>
                    {r.hits.map((h, n) => <option key={h.provider + h.id} value={n}>{[h.publisher ?? "Editora não informada", h.year, h.pages && `${h.pages} p.`].filter(Boolean).join(", ")}</option>)}<option value={-1}>Sem capa, só os meus dados</option></select>}
              </div>
            </li>
          );
        })}</ul>
        {needsSql && <p className="note bad" role="alert">Para as reações (como “{chosen.find((r) => r.book.reaction)!.book.reaction}”) virem junto, falta executar o arquivo reacao.sql no Supabase. Depois, recarregue o app e cole os livros de novo.</p>}
        <footer className="sheet-foot">{done && !chosen.length ? <button type="button" className="btn" onClick={onClose}>Fechar</button>
          : <button type="button" className="btn" disabled={busy || searching || preparing || needsSql || !chosen.length} onClick={go}>{busy ? "Trazendo…" : searching ? "Procurando capas…" : done ? "Tentar de novo" : `Trazer ${plural(chosen.length, "livro", "livros")}`}</button>}</footer>
      </>}
    </Sheet>
  );
}
