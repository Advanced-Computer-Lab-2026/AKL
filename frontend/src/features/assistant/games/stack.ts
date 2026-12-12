import { H, W, clamp, text, type Engine, type MakeEngine } from "./engine";

const BLOCK_H = 22;
const FLOOR = H - 50;

interface Block {
  x: number;
  w: number;
  color: number;
}
interface Debris {
  x: number;
  y: number;
  w: number;
  vy: number;
  color: number;
}

/** Sage stack: tap to drop the sliding block; whatever overhangs is cut off. */
export const makeStack: MakeEngine = (env) => {
  const { ctx, colors } = env;
  const palette = [colors.sage, colors.paleSage, colors.tan, colors.eye];
  const blocks: Block[] = [{ x: (W - 150) / 2, w: 150, color: 0 }];
  const debris: Debris[] = [];
  let cur = { x: 0, w: 150, dir: 1, speed: 110 };
  let camera = 0;
  let over = false;

  const yOf = (i: number) => FLOOR - (i + 1) * BLOCK_H;
  const placed = () => blocks.length - 1;

  function cut(x: number, w: number, color: number, level: number) {
    if (w > 0.5) debris.push({ x, y: yOf(level), w, vy: 0, color });
  }

  const engine: Engine = {
    update(dt) {
      for (const d of debris) {
        d.vy += 900 * dt;
        d.y += d.vy * dt;
      }
      while (debris.length && debris[0].y > H + camera + 60) debris.shift();
      const target = Math.max(0, (blocks.length - 9) * BLOCK_H);
      camera += (target - camera) * Math.min(1, dt * 6);
      if (over) return;
      cur.x += cur.dir * cur.speed * dt;
      if (cur.x < 0) {
        cur.x = 0;
        cur.dir = 1;
      } else if (cur.x + cur.w > W) {
        cur.x = W - cur.w;
        cur.dir = -1;
      }
    },
    draw() {
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = colors.cream;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(0, FLOOR + camera, W, 1);
      ctx.globalAlpha = 1;
      const rect = (b: Block | Debris, y: number) => {
        ctx.fillStyle = palette[b.color % palette.length];
        ctx.beginPath();
        ctx.roundRect(b.x, y + camera, b.w, BLOCK_H - 2, 4);
        ctx.fill();
      };
      blocks.forEach((b, i) => rect(b, yOf(i)));
      for (const d of debris) rect(d, d.y);
      if (!over) rect({ x: cur.x, w: cur.w, color: blocks.length }, yOf(blocks.length));
      text(ctx, String(placed()), W / 2, 34, 38, colors.cream, "center", true);
      if (placed() === 0) text(ctx, "Tap to drop the block", W / 2, 70, 14, colors.cream);
    },
    tap() {
      if (over) return;
      const prev = blocks[blocks.length - 1];
      const left = Math.max(cur.x, prev.x);
      const right = Math.min(cur.x + cur.w, prev.x + prev.w);
      const overlap = right - left;
      const level = blocks.length;
      if (overlap <= 0) {
        cut(cur.x, cur.w, level, level);
        over = true;
        env.sfx("lose");
        env.react("wrong");
        env.end(`Tower of ${placed()} ${placed() === 1 ? "block" : "blocks"}`);
        return;
      }
      let block: Block;
      if (Math.abs(cur.x - prev.x) < 5) {
        block = { x: prev.x, w: prev.w, color: level };
        env.sfx("perfect");
        env.react("happy");
      } else {
        block = { x: left, w: overlap, color: level };
        cut(cur.x < prev.x ? cur.x : right, cur.w - overlap, level, level);
        env.sfx("drop");
      }
      blocks.push(block);
      const speed = clamp(110 + placed() * 7, 110, 320);
      cur = { x: cur.dir > 0 ? W - block.w : 0, w: block.w, dir: cur.dir > 0 ? -1 : 1, speed };
    },
    move() {},
    nudge() {},
  };
  return engine;
};
