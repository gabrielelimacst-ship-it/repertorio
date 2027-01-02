import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { StrictMode, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import "@fontsource-variable/roboto-serif/wdth.css";
import "./app.css";
import { Art, Logo, type ArtName } from "./components/Art";
import { Icon, Pick } from "./components/ui";
import { LibraryContext, ToastContext, useLoadLibrary, WholeLibraryContext } from "./lib/data";
import { keepSteady } from "./lib/steady";
import { goBack, notePlace } from "./lib/trail";
import { configured, supabase } from "./lib/supabase";
import { KIND_EMOJI, WORLD } from "./lib/format";
import { only, WorldContext, worldFromHash, WORLDS, type WorldId } from "./lib/world";
import { Biblioteca } from "./pages/Biblioteca";
import { Buscar } from "./pages/Buscar";
import { Diario } from "./pages/Diario";
import { Entrada } from "./pages/Entrada";
import { Entrar, FaltaConfigurar } from "./pages/Entrar";
import { Inicio } from "./pages/Inicio";
import { Lista, Listas } from "./pages/Listas";
import { Metas } from "./pages/Metas";
import { Numeros } from "./pages/Numeros";
import { Obra } from "./pages/Obra";
import { Perfil } from "./pages/Perfil";

// com desenho = aparece embaixo no celular (o Perfil, num botão redondo ao lado da barra); os demais ficam no topo, só com a palavra. A biblioteca usa o desenho da categoria.
const NAV: [string, string, ArtName?][] = [
  ["/", "Início", "inicio"], ["/biblioteca", "Biblioteca", "livro"], ["/buscar", "Buscar", "buscar"], ["/diario", "Diário", "anotar"], ["/listas", "Listas", "listas"],
  ["/numeros", "Números"], ["/metas", "Metas"], ["/perfil", "Perfil", "perfil"],
];

/** O primeiro pedaço do endereço escolhe o mundo; sem ele, a entrada com as três portas. */
const onHash = (f: () => void) => { addEventListener("hashchange", f); addEventListener("popstate", f); return () => { removeEventListener("hashchange", f); removeEventListener("popstate", f); }; };
function Places() {
  const world = useSyncExternalStore(onHash, () => worldFromHash(location.hash));
  if (!world) return <Entrada />;
  // basename: dentro de um mundo, todos os links continuam nele
  return <HashRouter key={world} basename={`/${world}`}><WorldContext value={WORLDS[world]}><Shell world={world} /></WorldContext></HashRouter>;
}

const PLACES: [string, string][] = [...(["livros", "filmes", "series"] as const).map((w): [string, string] => [w, `${KIND_EMOJI[WORLDS[w]]} ${WORLD[WORLDS[w]].name}`]), ["tudo", "✨ Tudo junto"], ["", "🏠 Tela de abertura"]];

function Shell({ world }: { world: WorldId }) {
  const kind = WORLDS[world];
  const { data, error, refetch, isFetching } = useLoadLibrary(), { pathname, key } = useLocation();
  const lib = useMemo(() => data && only(data, kind), [data, kind]);
  const how = useNavigationType();
  useEffect(() => notePlace(how === "REPLACE"), [key, how]);
  // a tela entra pelo lado para onde se vai: guias na ordem do menu; uma obra ou lista aberta vem da direita; voltar vem da esquerda
  const screen = pathname.startsWith("/perfil") ? "/perfil" : pathname; // os assuntos do Perfil são janelas, não telas
  const [turn, setTurn] = useState({ screen, side: 0 });
  if (turn.screen !== screen) {
    const from = NAV.findIndex(([to]) => to === turn.screen), to = NAV.findIndex(([x]) => x === screen);
    setTurn({ screen, side: how === "POP" ? -1 : from < 0 || to < 0 || to > from ? 1 : -1 });
  }
  // tela nova começa no topo; ao voltar, o navegador devolve à posição em que você estava
  useEffect(() => { if (how !== "POP") scrollTo(0, 0); }, [pathname, how]);
  if (error && !data) return <main className="page"><h1 className="page-title">Não consegui abrir sua biblioteca</h1><p className="note bad">{error.message}</p><p><button className="btn" disabled={isFetching} onClick={() => refetch()}>Tentar de novo</button> <button className="link" onClick={() => supabase.auth.signOut()}>Sair</button></p></main>;
  return (
    <div className={`world w-${world}`}><div className="edge" aria-hidden="true" />
      <nav className="nav" aria-label="Principal"><button type="button" className="round go-back" aria-label="Voltar para a tela anterior" onClick={goBack}><Icon n="esq" /></button><a href="#/" className="brand" aria-label="Tela de abertura"><Logo /></a>
        {/* trocar de categoria mantém a guia; uma obra ou lista aberta é só daquela, então volta ao início */}
        <Pick label="Categoria" value={world} options={PLACES} onChange={(w) => { location.hash = w ? `#/${w}${pathname !== "/" && NAV.some(([to]) => to === pathname) ? pathname : ""}` : "#/"; }} />
        {NAV.map(([to, label, art]) => <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `${art === "perfil" ? "nav-me" : art ? "nav-m" : "nav-top"}${isActive ? " active" : ""}`}>{art && <Art n={art === "livro" && kind ? kind : art} />}<span>{label}</span></NavLink>)}</nav>
      <main>{data && lib ? <WholeLibraryContext value={data}><LibraryContext value={lib}><div key={screen} className="screen" style={{ "--side": turn.side } as CSSProperties}><Routes>
        <Route path="/" element={<Inicio />} /><Route path="/biblioteca" element={<Biblioteca />} /><Route path="/buscar" element={<Buscar />} /><Route path="/obra/:id" element={<Obra />} />
        <Route path="/diario" element={<Diario />} /><Route path="/listas" element={<Listas />} /><Route path="/listas/:id" element={<Lista />} /><Route path="/numeros" element={<Numeros />} />
        <Route path="/metas" element={<Metas />} /><Route path="/perfil" element={<Perfil />} /><Route path="/perfil/:part" element={<Perfil />} /><Route path="*" element={<Inicio />} />
      </Routes></div></LibraryContext></WholeLibraryContext> : <p className="page muted" role="status">Abrindo sua biblioteca…</p>}</main>
    </div>
  );
}

function App() {
  const [session, setSession] = useState<Session | null>(), [recovery, setRecovery] = useState(false);
  const [toast, setToast] = useState<{ text: string; bad?: boolean }>(), timer = useRef<number>(undefined), client = useQueryClient();
  const show = useCallback((text: string, bad?: boolean) => { clearTimeout(timer.current); setToast({ text, bad }); timer.current = window.setTimeout(() => setToast(undefined), bad ? 8000 : 3500); }, []);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (event === "SIGNED_OUT") { client.clear(); location.hash = "#/"; } // outra pessoa pode entrar neste aparelho; quem entra começa pelas portas
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);
  return (
    <ToastContext value={show}>
      {session === undefined ? null : recovery ? <Entrar recovery onDone={() => setRecovery(false)} /> : session ? <Places key={session.user.id} /> : <Entrar />}
      <div className="toasts" popover="manual" ref={(el) => { if (el) { if (el.matches(":popover-open")) el.hidePopover(); if (toast) el.showPopover(); } }} role={toast?.bad ? "alert" : "status"}>{toast && <p className={toast.bad ? "toast bad" : "toast"}>{toast.text}</p>}</div>
    </ToastContext>
  );
}

keepSteady();
createRoot(document.getElementById("root")!).render(
  <StrictMode>{configured ? <QueryClientProvider client={new QueryClient()}><App /></QueryClientProvider> : <FaltaConfigurar />}</StrictMode>,
);
