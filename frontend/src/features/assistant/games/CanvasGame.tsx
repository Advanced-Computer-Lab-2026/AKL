import * as React from "react";

import { H, W, readColors, type Engine, type Env, type MakeEngine } from "./engine";

interface CanvasGameProps {
  make: MakeEngine;
  env: Omit<Env, "ctx" | "colors">;
  label: string;
}

const RATIO = W / H;

/** Runs one canvas game: the frame loop, pointer and keyboard input, and fitting the canvas to the panel. */
export function CanvasGame({ make, env, label }: CanvasGameProps) {
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const engineRef = React.useRef<Engine | null>(null);
  const [size, setSize] = React.useState({ w: 0, h: 0 });

  React.useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const fit = () => {
      const w = Math.min(wrap.clientWidth, wrap.clientHeight * RATIO);
      setSize({ w: Math.floor(w), h: Math.floor(w / RATIO) });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return undefined;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    let finished = false;
    const engine = make({
      ...env,
      ctx,
      colors: readColors(canvas),
      end: (summary) => {
        finished = true;
        env.end(summary);
      },
    });
    engineRef.current = engine;
    canvas.focus({ preventScroll: true });

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      engine.update(dt);
      engine.draw();
      if (!finished) raf = window.requestAnimationFrame(frame);
    };
    raf = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(raf);
      engineRef.current = null;
    };
    // The engine is made once per run; the stage remounts this for each new game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function logicalX(e: React.PointerEvent) {
    const rect = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * W;
  }

  return (
    <div ref={wrapRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={label}
        style={{ width: size.w, height: size.h }}
        className="touch-none rounded-container border border-(--notta-stage-foreground)/20 outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
        onPointerDown={(e) => {
          engineRef.current?.move(logicalX(e));
          engineRef.current?.tap();
        }}
        onPointerMove={(e) => engineRef.current?.move(logicalX(e))}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            engineRef.current?.tap();
          } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            engineRef.current?.nudge(e.key === "ArrowLeft" ? -1 : 1);
          }
        }}
      />
    </div>
  );
}
