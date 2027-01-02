/** Quantas telas do app existem atrás desta. Fica guardado em cada passo do histórico do navegador, então vale também ao trocar de categoria e ao recarregar. */
let here = -1;

/** Chamar a cada endereço novo. `swapped` = o endereço foi trocado no lugar (filtros), sem criar um passo. */
export function notePlace(swapped = false) {
  const known = (history.state as { depth?: number } | null)?.depth;
  here = known ?? Math.max(0, swapped ? here : here + 1);
  if (known == null) history.replaceState({ ...history.state, depth: here }, "");
}
export const hasPrevious = () => here > 0;
/** Volta uma tela; se o app foi aberto direto nesta, vai para a abertura. */
export function goBack() {
  if (hasPrevious()) history.back(); else location.hash = "#/";
}
