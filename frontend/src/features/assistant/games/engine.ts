import type { Sfx } from "./sfx";

/** Every canvas game draws in this fixed space; the canvas is scaled to fit the panel. */
export const W = 300;
export const H = 400;

export interface Colors {
  bg: string;
  cream: string;
  sage: string;
  paleSage: string;
  tan: string;
  ink: string;
  eye: string;
}

export interface Env {
  ctx: CanvasRenderingContext2D;
  colors: Colors;
  sfx: (kind: Sfx) => void;
  /** Makes No'ta, standing on the box, cheer or wince. */
  react: (mood: "happy" | "wrong") => void;
  /** The game is over: the stage shows this line. */
  end: (summary: string) => void;
}

export interface Engine {
  update: (dt: number) => void;
  draw: () => void;
  tap: () => void;
  move: (x: number) => void;
  nudge: (dir: -1 | 1) => void;
}

export type MakeEngine = (env: Env) => Engine;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function readColors(el: Element): Colors {
  const css = getComputedStyle(el);
  const get = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: get("--notta-stage", "#45362D"),
    cream: get("--notta-stage-foreground", "#F0EAD2"),
    sage: get("--khana-body", "#ADC178"),
    paleSage: get("--brand-pale-sage", "#DDE5B6"),
    tan: get("--khana-dot", "#A98467"),
    ink: get("--khana-ink", "#45362D"),
    eye: get("--khana-eye", "#F8F4E4"),
  };
}

export function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "center",
  heading = false,
) {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.font = heading
    ? `${size}px Fraunces, Georgia, serif`
    : `600 ${size}px "Source Sans 3", system-ui, sans-serif`;
  ctx.fillText(value, x, y);
}

/** A tiny No'ta: the sage body with two eyes. */
export function drawNota(
  ctx: CanvasRenderingContext2D,
  c: Colors,
  x: number,
  y: number,
  w: number,
  h: number,
  look = 0,
) {
  ctx.fillStyle = c.sage;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.3);
  ctx.fill();
  for (const ex of [0.3, 0.7]) {
    ctx.fillStyle = c.eye;
    ctx.beginPath();
    ctx.arc(x + w * ex, y + h * 0.38, w * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.arc(x + w * ex + look, y + h * 0.4, w * 0.066, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = Math.max(1.5, w * 0.04);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x + w * 0.5, y + h * 0.56, w * 0.12, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
}
