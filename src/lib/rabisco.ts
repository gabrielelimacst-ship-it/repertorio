/** O rabisco da caneta é um gesto, não um estado: desenha em volta do que a pessoa acabou de escolher e some. */
const LASTS = 1100;
const timers = new WeakMap<Element, number>();

export function scribble(el: HTMLElement) {
  clearTimeout(timers.get(el));
  delete el.dataset.risco;
  void el.offsetWidth; // tocar de novo redesenha do começo
  el.dataset.risco = "";
  timers.set(el, window.setTimeout(() => { delete el.dataset.risco; }, LASTS));
}

export function listenForChoices() {
  document.addEventListener("click", (e) => {
    const el = e.target instanceof Element && e.target.closest<HTMLElement>(".tabs button, button.chip, .nav a:not(.brand)");
    // desmarcar não ganha rabisco
    if (el && !(el.matches(".chip") && el.getAttribute("aria-pressed") === "true")) scribble(el);
  }, true);
}
