/** Mantém a tela firme: arrastar nunca carrega imagens ou links, e as faixas horizontais correm com o mouse como correm com o dedo. */
export function keepSteady() {
  document.addEventListener("dragstart", (e) => { if (e.target instanceof Element && e.target.closest("a, img, svg, button")) e.preventDefault(); });

  document.addEventListener("pointerdown", (down) => {
    if (down.pointerType !== "mouse" || down.button !== 0 || !(down.target instanceof Element)) return;
    const row = down.target.closest<HTMLElement>(".strip, .row-scroll");
    if (!row || row.scrollWidth <= row.clientWidth) return;
    const from = row.scrollLeft;
    let moved = false;
    const move = (e: PointerEvent) => {
      if (!moved && Math.abs(e.clientX - down.clientX) < 6) return;
      moved = true;
      row.scrollLeft = from - (e.clientX - down.clientX);
    };
    const up = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      if (!moved) return;
      // soltar depois de arrastar não é um clique: não abre a obra
      const swallow = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, { capture: true }), 0);
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });
}
