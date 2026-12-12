import { H, W, clamp, drawNota, text, type Engine, type MakeEngine } from "./engine";

const PLAYER_W = 56;
const PLAYER_H = 38;
const PLAYER_Y = H - PLAYER_H - 10;

interface Note {
  x: number;
  y: number;
  vy: number;
  color: number;
}

/** Catch the notes: slide No'ta under the falling notes; three misses end it. */
export const makeNotes: MakeEngine = (env) => {
  const { ctx, colors } = env;
  const palette = [colors.sage, colors.paleSage, colors.tan];
  const notes: Note[] = [];
  let x = W / 2;
  let lives = 3;
  let caught = 0;
  let spawn = 0.4;
  let over = false;

  const engine: Engine = {
    update(dt) {
      if (over) return;
      spawn -= dt;
      if (spawn <= 0) {
        notes.push({
          x: 20 + Math.random() * (W - 40),
          y: -12,
          vy: clamp(120 + caught * 3, 120, 270),
          color: Math.floor(Math.random() * palette.length),
        });
        spawn = Math.max(0.38, 0.95 - caught * 0.014);
      }
      for (let i = notes.length - 1; i >= 0; i -= 1) {
        const n = notes[i];
        n.y += n.vy * dt;
        const inReach = n.y + 8 >= PLAYER_Y && n.y - 8 <= PLAYER_Y + PLAYER_H;
        if (inReach && Math.abs(n.x - x) < PLAYER_W / 2 + 6) {
          notes.splice(i, 1);
          caught += 1;
          env.sfx("catch");
          if (caught % 10 === 0) env.react("happy");
        } else if (n.y - 10 > H) {
          notes.splice(i, 1);
          lives -= 1;
          env.sfx("miss");
          env.react("wrong");
          if (lives <= 0) {
            over = true;
            env.sfx("lose");
            env.end(`Caught ${caught} ${caught === 1 ? "note" : "notes"}`);
          }
        }
      }
    },
    draw() {
      ctx.fillStyle = colors.bg;
      ctx.fillRect(0, 0, W, H);
      for (const n of notes) {
        ctx.fillStyle = palette[n.color];
        ctx.strokeStyle = palette[n.color];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(n.x, n.y, 9, 7, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(n.x + 8, n.y - 2);
        ctx.lineTo(n.x + 8, n.y - 24);
        ctx.lineTo(n.x + 17, n.y - 19);
        ctx.stroke();
      }
      drawNota(ctx, colors, x - PLAYER_W / 2, PLAYER_Y, PLAYER_W, PLAYER_H, 0);
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.roundRect(14 + i * 20, 16, 12, 12, 3);
        ctx.fillStyle = colors.tan;
        ctx.strokeStyle = colors.tan;
        ctx.lineWidth = 2;
        if (i < lives) ctx.fill();
        else ctx.stroke();
      }
      text(ctx, String(caught), W - 20, 24, 30, colors.cream, "right", true);
      if (caught === 0 && notes.length < 2)
        text(ctx, "Slide to catch the notes", W / 2, H / 2, 14, colors.cream);
    },
    tap() {},
    move(px) {
      x = clamp(px, PLAYER_W / 2, W - PLAYER_W / 2);
    },
    nudge(dir) {
      x = clamp(x + dir * 28, PLAYER_W / 2, W - PLAYER_W / 2);
    },
  };
  return engine;
};
