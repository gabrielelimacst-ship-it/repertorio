import { useEffect, useState, type MouseEvent } from "react";
import { Art, Logo } from "../components/Art";
import { useLoadLibrary } from "../lib/data";
import { cap, KIND } from "../lib/format";
import { notePlace } from "../lib/trail";
import { WORLD_OF } from "../lib/world";

const READ = 3300, LEAVE = 350; // READ = 2,6 s de leitura + 0,7 s sumindo (ver .opening no CSS)
let seen = false; // a abertura toca uma vez a cada vez que o app é aberto; voltar de uma categoria não repete

/** O nome e a definição aparecem, somem, e surgem os três desenhos. Um toque adianta. */
export function Entrada() {
  useEffect(() => notePlace(), []);
  useLoadLibrary(); // já vai buscando a biblioteca enquanto a abertura toca
  const [step, setStep] = useState<"opening" | "out" | "home">(seen ? "home" : "opening");
  useEffect(() => {
    if (step === "home") { seen = true; return; }
    const t = setTimeout(() => setStep("home"), step === "out" ? LEAVE : READ);
    return () => clearTimeout(t);
  }, [step]);
  useEffect(() => {
    if (step !== "opening") return;
    const skip = () => setStep("out");
    addEventListener("keydown", skip);
    return () => removeEventListener("keydown", skip);
  }, [step]);
  return step === "home" ? <Home /> : (
    <main className={step === "out" ? "opening out" : "opening"} onClick={() => setStep("out")}>
      <h1><Logo /></h1>
      <p><i>s.m.</i> Conjunto de obras que uma pessoa conhece a fundo.</p>
    </main>
  );
}

/** A entrada some e a categoria surge. */
const FADE = 220;
function Home() {
  const [going, setGoing] = useState(false);
  function go(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    const { hash } = e.currentTarget;
    setGoing(true);
    setTimeout(() => { location.hash = hash; }, FADE);
  }
  return (
    <main className={going ? "home out" : "home"}>
      <h1 className="sr">Repertô: escolha livros, filmes ou séries</h1>
      <nav className="rows" aria-label="Categorias">{(["livro", "filme", "serie"] as const).map((k) => <a key={k} href={`#/${WORLD_OF[k]}`} className="row" onClick={go}><Art n={k} />{cap(KIND[k].many)}</a>)}</nav>
      <footer className="home-foot"><a href="#/tudo" onClick={go}>Ver tudo junto</a><a href="#/tudo/perfil" onClick={go}>Perfil</a></footer>
    </main>
  );
}
