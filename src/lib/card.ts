import circulo from "../brand/circulo.svg?raw";
import filme from "../brand/filme.svg?raw";
import larguei from "../brand/larguei.svg?raw";
import livro from "../brand/livro.svg?raw";
import logo from "../brand/logo.svg?raw";
import serie from "../brand/serie.svg?raw";
import texto from "../brand/cartaz-texto.woff2?url";
import textoExt from "../brand/cartaz-texto-ext.woff2?url";
import titulo from "../brand/cartaz-titulo.woff2?url";
import tituloExt from "../brand/cartaz-titulo-ext.woff2?url";
import type { Kind } from "../domain/types";

/** Os quatro cartões de "Avaliação para o IG", do livro da marca. As medidas abaixo são as de lá, em pixels da imagem final. */
export type CardFormat = "letras" | "capa" | "post" | "larguei";
export interface Card { kind: Kind; title: string; by: string; /** de 1 a 5 */ stars: number | null; text: string }

const INK = "#161514", PAPER = "#FFFFFF", PEN = "#C41A29", TABLE = "#DADCDA";

// Cortes fixos da Roboto Serif (50% e 85% de largura): nem todo navegador estreita uma fonte variável dentro de uma imagem.
let fonts: Promise<unknown> | undefined;
const loadFonts = () => (fonts ??= Promise.all(([["Cartaz", titulo, tituloExt], ["Cartaz Texto", texto, textoExt]] as const).flatMap(([family, latin, ext]) => [
  new FontFace(family, `url(${ext})`, { unicodeRange: "U+100-24F, U+1E00-1EFF" }), new FontFace(family, `url(${latin})`, { unicodeRange: "U+0-FF, U+131, U+152-153, U+2000-206F, U+20AC, U+2122, U+2212" }),
]).map(async (f) => { document.fonts.add(await f.load()); })).catch((e) => { fonts = undefined; throw e; }));

/** As capas do Google não deixam ser copiadas por outro site; passam pelo nosso endereço (`vercel.json`). */
export function coverSources(url: string): string[] {
  const u = new URL(url, "https://x.invalid");
  if (u.hostname === "image.tmdb.org") return [url.replace(/\/t\/p\/w\d+\//, "/t/p/w780/"), url];
  if (/^books\.google\./.test(u.hostname) && u.pathname === "/books/content") return [`/capa-google${u.search}&fife=w800`, `/capa-google${u.search}`];
  return [url];
}
export async function loadCover(url: string): Promise<HTMLImageElement | null> {
  for (const src of coverSources(url)) {
    try {
      const r = await fetch(src), blob = await r.blob();
      if (!r.ok || !blob.type.startsWith("image/")) continue;
      const img = new Image(), local = URL.createObjectURL(blob);
      try { img.src = local; await img.decode(); } finally { URL.revokeObjectURL(local); }
      if (img.naturalWidth > 1) return img;
    } catch { /* tenta o próximo endereço */ }
  }
  return null;
}

type Ctx = CanvasRenderingContext2D;
interface Type { size: number; line: number; bold?: boolean; tight?: number }
const setType = (c: Ctx, t: Type) => { c.font = `${t.size}px ${t.bold ? "Cartaz" : '"Cartaz Texto"'}, serif`; if ("letterSpacing" in c) c.letterSpacing = `${(t.tight ?? 0) * t.size}px`; };

/** Quebra em linhas. Uma palavra maior que a largura é partida, para nunca sair do cartão. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const block of text.split("\n")) {
    let line = "";
    for (let word of block.split(/\s+/).filter(Boolean)) {
      if (line && measure(`${line} ${word}`) <= width) { line += ` ${word}`; continue; }
      if (line) out.push(line);
      while (measure(word) > width && word.length > 1) {
        let n = word.length - 1;
        while (n > 1 && measure(word.slice(0, n)) > width) n--;
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      line = word;
    }
    if (line) out.push(line);
  }
  return out;
}

/** Escreve no maior tamanho que couber; no menor deles, corta com reticências. Devolve onde o texto terminou. */
function write(c: Ctx, text: string, x: number, top: number, width: number, height: number, t: Type, min: number, end = ""): number {
  let size = t.size, lines: string[];
  for (;;) {
    setType(c, { ...t, size });
    lines = wrap(text, width, (s) => c.measureText(s).width);
    const whole = text.split(/\s+/).every((w) => c.measureText(w).width <= width);
    if ((whole && lines.length * size * t.line <= height) || size <= min) break;
    size = Math.max(min, size - 2);
  }
  const room = Math.max(1, Math.floor(height / (size * t.line)));
  if (lines.length > room) {
    lines = lines.slice(0, room);
    let last = lines[room - 1]!;
    while (last && c.measureText(`${last}…${end}`).width > width) last = last.slice(0, -1);
    lines[room - 1] = `${last.replace(/[\s,.;:]+$/, "")}…${end}`;
  }
  const m = c.measureText("x"), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent, step = size * t.line;
  lines.forEach((l, i) => c.fillText(l, x, top + i * step + (step - up - down) / 2 + up));
  return top + lines.length * step;
}

/** Os desenhos são nossos e só têm caminhos preenchidos: dá para pintar direto, na cor que o cartão pede. */
function art(c: Ctx, svg: string, x: number, y: number, width: number, colors: { ink: string; paper?: string; pen?: string }) {
  const k = width / Number(/viewBox="0 0 ([\d.]+)/.exec(svg)![1]);
  c.save(); c.translate(x, y); c.scale(k, k);
  for (const [, fill, rule, d] of svg.matchAll(/<path fill="([^"]+)"(?: fill-rule="(\w+)")? d="([^"]+)"/g)) {
    c.fillStyle = fill === "currentColor" ? colors.ink : fill!.includes("--bg") ? colors.paper ?? PAPER : colors.pen ?? PEN;
    c.fill(new Path2D(d), rule === "evenodd" ? "evenodd" : "nonzero");
  }
  c.restore();
}

/** De 1 a 5, com a caneta em volta da nota. */
function scale(c: Ctx, stars: number, left: number, right: number, top: number, size: number, cell: number, ring: [dx: number, dy: number, w: number], ink: string, pen: string) {
  setType(c, { size, line: 1, bold: true });
  const m = c.measureText("5"), base = top + (size - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
  for (let n = 1; n <= 5; n++) {
    const x = left + ((right - left - cell) / 4) * (n - 1);
    c.fillStyle = ink; c.textAlign = "center"; c.fillText(String(n), x + cell / 2, base); c.textAlign = "left";
    if (n === stars) art(c, circulo, x + ring[0], top + ring[1], ring[2], { ink: pen });
  }
}
const rule = (c: Ctx, y: number, color: string) => { c.fillStyle = color; c.fillRect(72, y, 936, 6); };
const quoted = (s: string) => `“${s.trim().replace(/^["“”]+|["“”]+$/g, "")}”`;

const PAINT: Record<CardFormat, (c: Ctx, d: Card, cover: HTMLImageElement | null) => void> = {
  letras(c, d) {
    c.fillStyle = PEN; c.fillRect(0, 0, 1080, 1920); c.fillStyle = PAPER;
    let y = write(c, d.title, 72, 250, 968, 460, { size: 244, line: 0.9, bold: true, tight: -0.01 }, 96) + 41;
    y = write(c, d.by, 76, y, 932, 58, { size: 40, line: 1.45 }, 30);
    if (d.stars) { scale(c, d.stars, 60, 1020, y + 62, 170, 170, [-33, -18, 236], PAPER, PAPER); y += 62 + 170 + 50; }
    if (d.text.trim()) { y += 60; rule(c, y, PAPER); write(c, quoted(d.text), 72, y + 50, 936, 1510 - y - 50, { size: 66, line: 1.32 }, 42, "”"); }
    art(c, logo, 72, 1552, 340, { ink: PAPER, pen: PAPER });
  },
  capa(c, d, cover) {
    c.fillStyle = TABLE; c.fillRect(0, 0, 1080, 1920);
    if (cover) {
      // a capa entra inteira, sem corte: encosta embaixo para ficar junto do título
      const k = Math.min(560 / cover.naturalWidth, 820 / cover.naturalHeight), w = cover.naturalWidth * k, h = cover.naturalHeight * k;
      c.imageSmoothingQuality = "high"; c.drawImage(cover, 540 - w / 2, 1070 - h, w, h);
    } else {
      c.fillStyle = PAPER; c.fillRect(260, 250, 560, 820); c.fillStyle = INK;
      write(c, d.title, 300, 290, 480, 740, { size: 96, line: 1.02, bold: true }, 40);
    }
    c.fillStyle = INK;
    let y = write(c, d.title, 72, 1120, 936, 190, { size: 92, line: 1.02, bold: true }, 60) + 18;
    y = write(c, d.by, 72, y, 936, 56, { size: 38, line: 1.45 }, 30);
    if (d.stars) scale(c, d.stars, 60, 745, y + 43, 120, 120, [-38, -26, 196], INK, PEN);
    art(c, logo, 818, y + 97, 190, { ink: INK });
  },
  post(c, d) {
    c.fillStyle = PAPER; c.fillRect(0, 0, 1080, 1350); c.fillStyle = INK;
    let y = write(c, d.title, 72, 72, 936, 345, { size: 186, line: 0.92, bold: true, tight: -0.01 }, 80) + 26;
    y = write(c, d.by, 76, y, 932, 56, { size: 38, line: 1.45 }, 30);
    if (d.stars) { scale(c, d.stars, 60, 1020, y + 53, 160, 170, [-26, -17, 222], INK, PEN); y += 53 + 160 + 44; }
    if (d.text.trim()) { y += 60; rule(c, y, INK); c.fillStyle = INK; write(c, quoted(d.text), 72, y + 42, 936, 1130 - y - 42, { size: 60, line: 1.32 }, 38, "”"); }
    art(c, logo, 72, 1204, 320, { ink: INK });
    art(c, { livro, filme, serie }[d.kind], 878, 1164, 130, { ink: INK });
  },
  larguei(c, d) {
    c.fillStyle = INK; c.fillRect(0, 0, 1080, 1920); c.fillStyle = PAPER;
    write(c, "Larguei.", 62, 250, 970, 318, { size: 318, line: 1, bold: true, tight: -0.02 }, 200);
    art(c, larguei, 210, 590, 620, { ink: PAPER, paper: INK });
    rule(c, 1216, PAPER);
    let y = write(c, d.title, 72, 1258, 640, 226, { size: 110, line: 1.02, bold: true }, 60) + 6;
    y = write(c, d.by, 72, y, 936, 56, { size: 38, line: 1.45 }, 30) + 30;
    if (d.text.trim()) write(c, d.text.trim(), 72, y, 936, 1690 - y, { size: 50, line: 1.45 }, 34);
    art(c, logo, 748, 1276, 260, { ink: PAPER, pen: "#FF5A5F" }); // a caneta sobre preto
  },
};

export async function drawCard(format: CardFormat, d: Card, cover: HTMLImageElement | null): Promise<Blob> {
  await loadFonts();
  const canvas = document.createElement("canvas");
  canvas.width = 1080; canvas.height = format === "post" ? 1350 : 1920;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Este navegador não conseguiu desenhar a imagem.");
  PAINT[format](c, d, cover);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("Não deu para criar a imagem."))), "image/png"));
}

/** A nota vai de 0 a 10 no app e de 1 a 5 no cartão. */
export const starsOf = (score: number | null) => (score == null ? null : Math.min(5, Math.max(1, Math.round(score / 2))));
/** O começo da análise, cortado no fim de uma frase, para caber no cartão. */
export function excerpt(text: string, max = 200): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const cut = t.slice(0, max), stop = Math.max(...[". ", "! ", "? "].map((s) => cut.lastIndexOf(s)));
  return stop > 40 ? cut.slice(0, stop + 1) : `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max).replace(/[\s,.;:]+$/, "")}…`;
}
export const fileName = (title: string, format: CardFormat) => `repertô ${format} ${title}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-|-$/g, "") + ".png";
