import anotar from "../brand/anotar.svg?raw";
import buscar from "../brand/buscar.svg?raw";
import filme from "../brand/filme.svg?raw";
import inicio from "../brand/inicio.svg?raw";
import larguei from "../brand/larguei.svg?raw";
import listas from "../brand/listas.svg?raw";
import livro from "../brand/livro.svg?raw";
import logo from "../brand/logo.svg?raw";
import meio from "../brand/meio.svg?raw";
import perfil from "../brand/perfil.svg?raw";
import serie from "../brand/serie.svg?raw";
import sofa from "../brand/sofa.svg?raw";

const ART = { anotar, buscar, filme, inicio, larguei, listas, livro, meio, perfil, serie, sofa };
export type ArtName = keyof typeof ART;

/** Desenho da marca. Os SVGs são arquivos nossos, com a tinta em currentColor e o papel em --bg, para valerem no claro e no escuro. */
export const Art = ({ n }: { n: ArtName }) => <span className="art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[n] }} />;
/** O risco do ô é parte do nome: nunca sem ele, inclinado ou em outra cor. Toda branca só sobre vermelho. */
export const Logo = ({ white }: { white?: boolean }) => <span className={white ? "art logo white" : "art logo"} role="img" aria-label="Repertô" dangerouslySetInnerHTML={{ __html: logo }} />;
