import { H, W, clamp, drawNota, text, type Engine, type MakeEngine } from "./engine";

const GROUND = 34;
const SIZE = 30;
const PIPE_W = 52;
const GAP = 124;
const SPACING = 176;
const BIRD_X = 80;

interface Pipe {
  x: number;
  gapY: number;
  passed: boolean;
}

/** Flappy No'ta: tap to flap through the gaps. */
export const makeFlap: MakeEngine = (env) => {
  const { ctx, colors } = env;
  const pipes: Pipe[] = [];
  let y = H / 2 - SIZE;
  let vy = 0;
  let started = false;
  let over = false;
  let score = 0;
  let t = 0;

  const addPipe = (x: number) =>
    pipes.push({ x, gapY: 70 + Math.random() * (H - GROUND - GAP - 140), passed: false });

  function die() {
    over = true;
    env.sfx("lose");
    env.react("wrong");
    env.end(`Passed ${score} ${score === 1 ? "pipe" : "pipes"}`);
  }

  const engine: Engine = {
    update(dt) {
      t += dt;
      if (over) return;
      if (!started) {
        y = H / 2 - SIZE + Math.sin(t * 4) * 6;
        return;
      }
      vy += 900 * dt;
      y += vy * dt;
      const speed = clamp(120 + score * 3, 120, 190);
      for (const p of pipes) p.x -= speed * dt;
      if (pipes.length === 0 || pipes[pipes.length - 1].x < W - SPACING) addPipe(W + 10);
      if (pipes[0] && pipes[0].x < -PIPE_W) pipes.shift();
      for (const p of pipes) {
        if (!p.passed && p.x + PIPE_W < BIRD_X) {
          p.passed = true;
          score += 1;
          env.sfx("point");
          if (score % 10 === 0) env.react("happy");
        }
        const overlapsX = BIRD_X + SIZE > p.x && BIRD_X < p.x + PIPE_W;
        if (overlapsX && (y < p.gapY || y + SIZE > p.gapY + GAP)) return die();
      }
      if (y < -10 || y + SIZE > H - GROUND) die();
    },
    draw() {
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = colors.paleSage;
      for (const p of pipes) {
        ctx.beginPath();
        ctx.roundRect(p.x, -10, PIPE_W, p.gapY + 10, 6);
        ctx.roundRect(p.x, p.gapY + GAP, PIPE_W, H, 6);
        ctx.fill();
      }
      ctx.fillStyle = colors.tan;
      ctx.fillRect(0, H - GROUND, W, GROUND);
      ctx.save();
      ctx.translate(BIRD_X + SIZE / 2, y + SIZE / 2);
      ctx.rotate(clamp(vy / 700, -0.45, 0.9));
      drawNota(ctx, colors, -SIZE / 2, -SIZE / 2, SIZE, SIZE, 1.5);
      ctx.restore();
      text(ctx, String(score), W / 2, 40, 40, colors.cream, "center", true);
      if (!started) text(ctx, "Tap to flap", W / 2, H / 2 + 50, 16, colors.cream);
    },
    tap() {
      if (over) return;
      started = true;
      vy = -290;
      env.sfx("flap");
    },
    move() {},
    nudge() {},
  };
  return engine;
};
