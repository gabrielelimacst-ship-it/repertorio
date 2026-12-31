import { Link } from "react-router-dom";
import { experienceDate, experienceScore, seasonNumbers, seasonsSeen } from "../domain/rules";
import type { Completion } from "../domain/stats";
import type { Entry } from "../domain/types";
import { score, shortDate, statusLabel } from "../lib/format";
import { Cover, Score } from "./ui";

/** Filmes: o ano como um rolo de película. O mais recente vem primeiro; quadros vazios são o que falta para a meta. */
export function FilmStrip({ items, empty }: { items: Completion[]; empty: number }) {
  return (
    <div className="strip" tabIndex={0} role="region" aria-label="Filmes do ano"><ol>
      {[...items].reverse().map(({ entry, exp, date, repeat }) => (
        <li key={exp.id}><Link to={`/obra/${entry.work_id}`} title={entry.title} aria-label={`${entry.title}${experienceScore(exp) == null ? "" : `, nota ${score(experienceScore(exp))}`}`}>
          <Cover src={entry.cover} title={entry.title} kind="filme" /><Score value={experienceScore(exp)} /></Link>
          <small>{date && shortDate(date)}{repeat && ", de novo"}</small></li>
      ))}
      {Array.from({ length: Math.min(empty, 8) }, (_, i) => <li key={i} aria-hidden="true"><span className="frame" /></li>)}
    </ol></div>
  );
}

/** Séries: cada linha é uma série, cada bloco é uma temporada. Mostra onde você parou. */
export function SeasonBoard({ entries, onRegister }: { entries: Entry[]; onRegister: (e: Entry, season?: number) => void }) {
  return (
    <ul className="board">{entries.map((e) => {
      const all = seasonNumbers(e), seen = seasonsSeen(e), next = all.find((n) => !seen.has(n));
      const doing = e.experiences.findLast((x) => x.outcome === "em_andamento")?.season_number;
      const last = e.experiences.map(experienceDate).filter(Boolean).pop();
      return (
        <li key={e.work_id}><Link to={`/obra/${e.work_id}`} className="mini"><Cover src={e.cover} title={e.title} kind="serie" /></Link>
          <div><Link to={`/obra/${e.work_id}`} className="board-title">{e.title}</Link>
            {all.length > 0 && <span className="seasons-bar" role="img" aria-label={`${seen.size} de ${all.length} temporadas vistas`}>{all.map((n) => <i key={n} className={seen.has(n) ? "seen" : n === doing ? "doing" : ""}>{n}</i>)}</span>}
            <small>{all.length ? (next == null ? "Todas as temporadas vistas" : `${seen.size} de ${all.length} temporadas`) : statusLabel(e.status, "serie")}{last && ` · última em ${shortDate(last)}`}</small></div>
          {next != null && <button type="button" className="btn small light" onClick={() => onRegister(e, next)}>{next === doing ? "Terminei" : "Registrar"} T{next}</button>}
        </li>
      );
    })}</ul>
  );
}
