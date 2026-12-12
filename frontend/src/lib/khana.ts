/**
 * Khana — the Jadwal mascot (TypeScript port of SVG + spring physics + login
 * wiring, zero external dependencies). Styles live in `src/index.css`.
 * The login page calls it Khana; the assistant dock shows the same character as No'ta.
 */

export type KhanaMode =
  | "idle"
  | "email"
  | "password"
  | "peek"
  | "wrong"
  | "happy"
  | "pet"
  | "think"
  | "hum"
  | "inhale"
  | "exhale";

type MouthKind =
  "smile" | "smirk" | "frown" | "flat" | "wide" | "bliss" | "hmm";
type MouthPoints = readonly [number, number, number, number, number, number];

export interface KhanaLoginFields {
  email: HTMLInputElement;
  /** Left out when only one text field is watched, as in the assistant dock. */
  password?: HTMLInputElement | null;
  toggle?: HTMLElement | null;
}

export interface KhanaMountOptions {
  followPointer?: boolean;
  /**
   * On a wrong answer, stretch up and scroll into view so the login error popup
   * never covers the face. Off for the assistant dock, which is pinned on screen.
   */
  liftOnWrong?: boolean;
  /**
   * With `followPointer`, how long (ms) the eyes stay on the caret after the last
   * keystroke before they follow the pointer again. Unset: they stay on the caret.
   */
  caretFocusMs?: number;
}

export interface KhanaInstance {
  readonly el: SVGSVGElement;
  readonly mode: KhanaMode;
  setMode: (mode: KhanaMode) => void;
  /** Happy pose: for `ms`, or until `reset()` when no time is given. */
  success: (ms?: number) => void;
  wrong: (ms?: number) => void;
  reset: () => void;
  pet: () => void;
  /** Hum for `ms` (eyes up and to the side, a note floating away), then settle. */
  hum: (ms?: number) => void;
  /** Breathe with someone: eyes shut to breathe in, an open mouth to breathe out, rest on a hold. */
  breathe: (phase: "in" | "out" | "hold") => void;
  lookAt: (x: number, y: number) => void;
  bindLogin: (fields: KhanaLoginFields) => void;
  destroy: () => void;
}

interface SpringState {
  x: number;
  v: number;
  t: number;
  k: number;
  c: number;
}

const SVG_MARKUP = `
<svg class="khana" viewBox="30 6 300 296" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
  <g class="k-lean"><g class="k-pose"><g class="k-fx"><g class="k-breathe">
    <rect class="k-body" x="105" y="96" width="150" height="370" rx="36" shape-rendering="geometricPrecision"/>
    <g class="k-suit">
      <path class="k-shirt" d="M146 226 L180 276 L214 226 Z"/>
      <path class="k-jacket" d="M105 236 Q105 226 115 226 H146 L180 276 L214 226 H245 Q255 226 255 236 V470 H105 Z"/>
      <path class="k-lapel" d="M146 226 L168 262 L180 276 M214 226 L192 262 L180 276"/>
      <path class="k-tie-knot" d="M173 234 H187 L184 244 H176 Z"/>
      <path class="k-tie" d="M176 244 H184 L189 288 L180 297 L171 288 Z"/>
      <path class="k-pocket-square" d="M126 276 H144 V268 H126 Z"/>
    </g>
    <g class="k-face">
      <g class="k-eyeL">
        <g class="k-ball"><circle class="k-eye" cx="155" cy="160" r="15"/><circle class="k-ink k-pupil" cx="155" cy="160" r="7"/></g>
        <rect class="k-lid" x="138" y="109" width="34" height="34"/>
      </g>
      <g class="k-eyeR">
        <g class="k-ball"><circle class="k-eye" cx="205" cy="160" r="15"/><circle class="k-ink k-pupil" cx="205" cy="160" r="7"/></g>
        <rect class="k-lid" x="188" y="109" width="34" height="34"/>
      </g>
      <path data-f="closedL" class="k-stroke k-t" d="M146 152 L160 160 L146 168"/>
      <path data-f="closedR" class="k-stroke k-t" d="M214 152 L200 160 L214 168"/>
      <path data-f="happyEyes" class="k-stroke k-t" d="M142 166 Q155 149 168 166 M192 166 Q205 149 218 166"/>
      <path data-f="brows" class="k-stroke k-t" d="M139 141 L162 134 M221 141 L198 134"/>
      <path data-f="thinkBrow" class="k-stroke k-t" d="M191 137 Q205 127 220 135"/>
      <path data-f="mouthLine" class="k-stroke k-t k-mouth" d="M168 194 Q180 204 192 194"/>
      <g data-f="blush" class="k-t"><ellipse class="k-blush" cx="139" cy="184" rx="9" ry="5"/><ellipse class="k-blush" cx="221" cy="184" rx="9" ry="5"/></g>
      <circle data-f="mouthO" class="k-ink k-t" cx="180" cy="197" r="5.5"/>
      <g data-f="mouthOpen" class="k-t"><path class="k-ink k-mouth-open-fill" d="M164 189 Q180 217 196 189 Z"/><ellipse class="k-dotfill" cx="180" cy="202" rx="6" ry="3.4"/></g>
      <rect class="k-head" x="100" y="84" width="160" height="96" rx="30" fill="transparent" pointer-events="all"/>
      <g data-f="note" class="k-t"><g class="k-float"><ellipse class="k-note k-note-head" cx="158" cy="192" rx="4.5" ry="3.5" transform="rotate(-20 158 192)"/><path class="k-note k-note-stem" d="M162 191 V176 L169 179"/></g></g>
    </g>
    <g data-f="thoughts" class="k-t k-thought">
      <circle class="k-tb" cx="116" cy="86" r="3.6"/><circle class="k-tb" cx="103" cy="70" r="5.6"/>
      <g><circle class="k-tb" cx="78" cy="40" r="19"/><circle class="k-tdot" cx="70" cy="40" r="2.6"/><circle class="k-tdot" cx="78" cy="40" r="2.6"/><circle class="k-tdot" cx="86" cy="40" r="2.6"/></g>
    </g>
  </g></g></g>
  <g class="k-dot"><g class="k-dotbob"><g class="k-dotspin"><rect class="k-dotfill" x="-16" y="-16" width="32" height="32" rx="6" transform="rotate(45)"/></g></g></g>
  </g>
  <g class="k-hearts"></g>
</svg>`;

const SHOW: Record<KhanaMode, readonly string[]> = {
  idle: ["mouthLine"],
  email: ["mouthO"],
  password: ["closedL", "closedR", "mouthO", "note"],
  peek: ["closedL", "mouthLine"],
  wrong: ["brows", "mouthLine"],
  happy: ["happyEyes", "mouthOpen", "blush"],
  pet: ["happyEyes", "mouthLine", "blush"],
  think: ["thinkBrow", "mouthLine", "thoughts"],
  hum: ["mouthO", "note"],
  // Breathing in: eyes shut, a soft smile. Breathing out: a round open mouth, no tune.
  inhale: ["closedL", "closedR", "mouthLine"],
  exhale: ["mouthO"],
};

const OPEN: Record<KhanaMode, readonly [number, number]> = {
  idle: [1, 1],
  email: [1, 1],
  password: [0, 0],
  peek: [0, 1],
  wrong: [1, 1],
  happy: [0, 0],
  pet: [0, 0],
  think: [1, 1],
  hum: [1, 1],
  inhale: [0, 0],
  exhale: [1, 1],
};

const MOUTH_FOR: Record<KhanaMode, MouthKind> = {
  idle: "smile",
  email: "smile",
  password: "flat",
  peek: "smirk",
  wrong: "frown",
  happy: "wide",
  pet: "bliss",
  think: "hmm",
  hum: "flat",
  inhale: "smile",
  exhale: "flat",
};

const MOUTH: Record<MouthKind, MouthPoints> = {
  smile: [168, 194, 180, 204, 192, 194],
  smirk: [170, 197, 184, 203, 194, 190],
  frown: [168, 203, 180, 191, 192, 203],
  flat: [171, 197, 180, 197, 189, 197],
  wide: [164, 192, 180, 208, 196, 192],
  bliss: [165, 193, 180, 207, 195, 193],
  hmm: [171, 199, 181, 195, 192, 198],
};

const DOT: Record<KhanaMode, readonly [number, number, number]> = {
  idle: [180, 50, 0],
  email: [188, 50, 10],
  password: [160, 60, -22],
  peek: [172, 55, -8],
  happy: [180, 30, 0],
  wrong: [292, 278, 28],
  pet: [180, 42, 0],
  think: [206, 52, 0],
  hum: [170, 52, -12],
  inhale: [180, 46, 0],
  exhale: [180, 54, 0],
};

/** How far Khana stretches up, in SVG units, to keep its face above the error popup. */
const WRONG_RISE = 84;
/** Outlasts the popup (4s by default), so Khana never shrinks back behind it. */
const WRONG_HOLD_MS = 4300;

const THINK_DART_S = 1.25;
/** One float of the music note: how long `hum()` lasts by default. */
export const KHANA_HUM_MS = 1600;

const HEART =
  "M0 4 C-8 -3 -8 -10 -3.4 -10 C-1.4 -10 0 -8.6 0 -7.2 C0 -8.6 1.4 -10 3.4 -10 C8 -10 8 -3 0 4 Z";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

const INITIAL_SPRINGS: readonly (readonly [string, number, number, number])[] =
  [
    ["fx", 0, 170, 20],
    ["fy", 0, 170, 20],
    ["px", 0, 320, 30],
    ["py", 0, 320, 30],
    ["lean", 0, 110, 13],
    ["openL", 1, 420, 34],
    ["openR", 1, 420, 34],
    ["lidL", 0, 300, 30],
    ["lidR", 0, 300, 30],
    ["sx", 1, 200, 16],
    ["sy", 1, 200, 16],
    ["dx", 180, 110, 13],
    ["dy", 50, 110, 13],
    ["dr", 0, 110, 12],
    ["rise", 0, 200, 18],
  ];

export function mountKhana(
  container: HTMLElement,
  options: KhanaMountOptions = {},
): KhanaInstance {
  const followPointer = options.followPointer ?? true;
  const liftOnWrong = options.liftOnWrong ?? true;
  const { caretFocusMs } = options;
  let lastTypedAt = 0;
  container.insertAdjacentHTML("beforeend", SVG_MARKUP);
  const svg = container.lastElementChild as SVGSVGElement;

  const q = <T extends SVGElement>(selector: string): T => {
    const found = svg.querySelector<T>(selector);
    if (!found) throw new Error(`Khana: missing ${selector}`);
    return found;
  };

  const lean = q<SVGGElement>(".k-lean");
  const pose = q<SVGGElement>(".k-pose");
  const fx = q<SVGGElement>(".k-fx");
  const face = q<SVGGElement>(".k-face");
  const dot = q<SVGGElement>(".k-dot");
  const dotSpin = q<SVGGElement>(".k-dotspin");
  const mouth = q<SVGPathElement>(".k-mouth");
  const hearts = q<SVGGElement>(".k-hearts");
  const head = q<SVGRectElement>(".k-head");
  const features = Array.from(svg.querySelectorAll<SVGElement>("[data-f]"));
  const eyes = ([".k-eyeL", ".k-eyeR"] as const).map((sel) => {
    const g = q<SVGGElement>(sel);
    return {
      ball: g.querySelector<SVGGElement>(".k-ball")!,
      pupil: g.querySelector<SVGCircleElement>(".k-pupil")!,
      lid: g.querySelector<SVGRectElement>(".k-lid")!,
    };
  });

  const cleanups: Array<() => void> = [];
  function on<K extends keyof DocumentEventMap>(
    el: EventTarget,
    ev: K,
    fn: (event: DocumentEventMap[K]) => void,
    opts?: boolean | AddEventListenerOptions,
  ) {
    const listener = fn as EventListener;
    el.addEventListener(ev, listener, opts);
    cleanups.push(() => el.removeEventListener(ev, listener, opts));
  }

  const springs: Record<string, SpringState> = {};
  const addSpring = (name: string, x: number, k: number, c: number) => {
    springs[name] = { x, v: 0, t: x, k, c };
  };
  INITIAL_SPRINGS.forEach(([n, x, k, c]) => addSpring(n, x, k, c));
  MOUTH.smile.forEach((v, i) => addSpring(`m${i}`, v, 260, 24));

  const set = (name: string, target: number) => {
    const s = springs[name];
    if (s) s.t = target;
  };
  const look = (lx: number, ly: number, leanDeg: number) => {
    set("fx", lx * 16);
    set("fy", ly * 9);
    set("px", lx * 6);
    set("py", ly * 6);
    set("lean", leanDeg);
  };

  let mode: KhanaMode = "idle";
  let falling = false;
  let hold: number | null = null;
  let happyLock = false;
  let fields: KhanaLoginFields | null = null;
  // Thinking: the eyes dart between two spots every THINK_DART_S seconds.
  let thinkT = 0;
  let thinkDir = 1;

  function replay(el: SVGElement, cls: string) {
    el.classList.remove("k-jump", "k-shake", "k-spin");
    void el.getBoundingClientRect();
    el.classList.add(cls);
  }
  [fx, dotSpin].forEach((el) =>
    on(el, "animationend", () =>
      el.classList.remove("k-jump", "k-shake", "k-spin"),
    ),
  );

  function setMode(nextMode: KhanaMode, quiet = false) {
    const prev = mode;
    mode = nextMode;
    svg.dataset.mode = nextMode;
    features.forEach((f) =>
      f.classList.toggle("k-on", SHOW[nextMode].includes(f.dataset.f ?? "")),
    );
    set("openL", OPEN[nextMode][0]);
    set("openR", OPEN[nextMode][1]);
    set("lidL", nextMode === "wrong" ? 9 : 0);
    set("lidR", nextMode === "wrong" ? 9 : nextMode === "peek" ? 4 : 0);
    set("sx", nextMode === "pet" ? 1.025 : 1);
    set("sy", nextMode === "password" ? 0.98 : nextMode === "pet" ? 0.96 : 1);
    set("rise", nextMode === "wrong" && liftOnWrong ? WRONG_RISE : 0);
    MOUTH[MOUTH_FOR[nextMode]].forEach((v, i) => set(`m${i}`, v));
    svg.classList.toggle("k-petting", nextMode === "pet");

    if (nextMode === "password") look(-1, -0.25, 7);
    if (nextMode === "peek") look(0.6, -0.8, -3);
    if (nextMode === "wrong") look(0, 1.2, 0);
    if (nextMode === "happy") look(0, -0.3, 0);
    // Humming: eyes open, gazing up and off to the side, where the note floats.
    if (nextMode === "hum") look(-0.85, -1, 6);
    if (nextMode === "inhale") look(0, 0, 0);
    if (nextMode === "exhale") look(0, 0.2, 0);
    if (nextMode === "think") {
      thinkT = 0;
      thinkDir = 1;
      look(-0.8, -0.95, 5);
    }
    if (nextMode === "idle" && prev !== "idle") look(0.3, 0.1, -1);

    set("dx", DOT[nextMode][0]);
    set("dy", DOT[nextMode][1]);
    set("dr", DOT[nextMode][2]);
    if (nextMode === "wrong" && !falling && springs.dy) {
      springs.dy.v = -280;
    }
    falling = nextMode === "wrong";

    if (!quiet) {
      if (nextMode === "wrong") replay(fx, "k-shake");
      if (nextMode === "happy") {
        replay(fx, "k-jump");
        replay(dotSpin, "k-spin");
      }
    }
    if (nextMode !== prev) {
      svg.dispatchEvent(
        new CustomEvent("khana:mode", { detail: { mode: nextMode } }),
      );
    }
  }

  function lookAt(x: number, y: number, maxLean = 4) {
    const mtx = svg.getScreenCTM?.();
    if (!mtx) return;
    const p = svg.createSVGPoint();
    p.x = 180;
    p.y = 160;
    const c = p.matrixTransform(mtx);
    const lx = clamp((x - c.x) / 280, -1, 1);
    const ly = clamp((y - c.y) / 280, -1, 1);
    look(lx, ly, -lx * maxLean);
  }

  const measureCtx =
    typeof document !== "undefined"
      ? document.createElement("canvas").getContext("2d")
      : null;

  function lookAtCaret(input: HTMLInputElement) {
    const r = input.getBoundingClientRect();
    if (!measureCtx) {
      lookAt(r.left + r.width / 2, r.top + r.height / 2, 9);
      return;
    }
    const cs = getComputedStyle(input);
    measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const upto = input.value.slice(
      0,
      input.selectionStart ?? input.value.length,
    );
    const pad = parseFloat(cs.paddingLeft) || 0;
    const caretOffset = Math.min(
      measureCtx.measureText(upto).width,
      r.width - pad * 2,
    );
    lookAt(r.left + pad + caretOffset, r.top + r.height / 2, 9);
  }

  if (followPointer) {
    on(document, "pointermove", (e) => {
      const caretIdle =
        mode === "email" &&
        caretFocusMs !== undefined &&
        performance.now() - lastTypedAt > caretFocusMs;
      if (mode === "idle" || caretIdle) lookAt(e.clientX, e.clientY, 4);
    });
  }

  function restingMode(): KhanaMode {
    if (!fields) return "idle";
    const active = document.activeElement;
    if (active === fields.email) return "email";
    if (
      fields.password &&
      (active === fields.password ||
        (fields.toggle && active === fields.toggle))
    ) {
      return fields.password.type === "text" ? "peek" : "password";
    }
    return "idle";
  }

  function settle() {
    if (
      hold !== null ||
      happyLock ||
      mode === "pet" ||
      mode === "think" ||
      mode === "inhale" ||
      mode === "exhale"
    ) {
      return;
    }
    const next = restingMode();
    if (next !== mode) setMode(next);
    if (mode === "email" && fields) lookAtCaret(fields.email);
  }

  function bindLogin(bound: KhanaLoginFields) {
    fields = bound;
    const { email, password, toggle } = bound;
    const inputs = password ? [email, password] : [email];
    inputs.forEach((el) => on(el, "focus", settle));
    inputs.forEach((el) =>
      on(el, "blur", () => {
        window.setTimeout(settle, 0);
      }),
    );
    (["focus", "input", "keyup", "click", "select"] as const).forEach((ev) =>
      on(email, ev, () => {
        lastTypedAt = performance.now();
        if (mode === "email") lookAtCaret(email);
      }),
    );
    inputs.forEach((el) =>
      on(el, "input", () => {
        if (happyLock) {
          happyLock = false;
          settle();
        }
      }),
    );
    if (password) {
      const mo = new MutationObserver(() => {
        window.setTimeout(settle, 0);
      });
      mo.observe(password, { attributes: true, attributeFilter: ["type"] });
      cleanups.push(() => mo.disconnect());
    }
    if (toggle) {
      on(toggle, "mousedown", (e) => e.preventDefault());
    }
    settle();
  }

  /** Hold a pose for `ms`, then settle. A newer pose replaces the timer. */
  function holdFor(ms: number) {
    hold = window.setTimeout(() => {
      hold = null;
      settle();
    }, ms);
  }

  function success(ms?: number) {
    if (hold !== null) window.clearTimeout(hold);
    hold = null;
    // No time given: stay happy until reset (the login page, after signing in).
    happyLock = ms === undefined;
    setMode("happy");
    if (ms !== undefined) holdFor(ms);
  }

  function wrong(ms = WRONG_HOLD_MS) {
    if (hold !== null) window.clearTimeout(hold);
    happyLock = false;
    setMode("wrong");
    // The popup is pinned to the window, Khana to the page: on a short window its
    // bottom is off-screen, and the popup would land on its face.
    if (liftOnWrong) svg.scrollIntoView({ block: "end", behavior: "smooth" });
    holdFor(ms);
  }

  function hum(ms = KHANA_HUM_MS) {
    if (hold !== null) window.clearTimeout(hold);
    happyLock = false;
    setMode("hum");
    holdFor(ms);
  }

  function breathe(phase: "in" | "out" | "hold") {
    if (hold !== null) window.clearTimeout(hold);
    hold = null;
    happyLock = false;
    if (phase === "hold") setMode(restingMode());
    else setMode(phase === "in" ? "inhale" : "exhale");
  }

  function reset() {
    if (hold !== null) window.clearTimeout(hold);
    hold = null;
    happyLock = false;
    setMode(restingMode());
    if (mode === "email" && fields) lookAtCaret(fields.email);
  }

  let petEnergy = 0;
  let heartT = 0;
  let lastPetX = 180;
  let lastPt: { x: number; y: number } | null = null;
  let lastDir = 0;

  function toSvg(cx: number, cy: number) {
    const mtx = svg.getScreenCTM?.();
    if (!mtx) return { x: 180, y: 120 };
    const p = svg.createSVGPoint();
    p.x = cx;
    p.y = cy;
    return p.matrixTransform(mtx.inverse());
  }

  function stroke(x: number, dir: number) {
    if (springs.sy) springs.sy.v -= 0.55;
    if (springs.sx) springs.sx.v += 0.3;
    if (springs.dr) springs.dr.v += dir * 140;
    lastPetX = x;
    if (mode === "pet") {
      const lx = clamp((x - 180) / 70, -1, 1);
      look(lx * 0.4, -0.45, -lx * 7);
    }
  }

  function startPet() {
    heartT = 0.1;
    setMode("pet");
    stroke(lastPetX, 1);
  }

  function endPet() {
    if (happyLock) {
      setMode("happy", true);
      return;
    }
    const next = restingMode();
    setMode(next);
    if (next === "idle") look(0.1, -0.1, 0);
    if (next === "email" && fields) lookAtCaret(fields.email);
  }

  function heart(x: number, y: number) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
    el.setAttribute("d", HEART);
    el.classList.add(Math.random() < 0.6 ? "k-heart-warm" : "k-heart-cool");
    hearts.appendChild(el);
    if (typeof el.animate !== "function") {
      el.remove();
      return;
    }
    const dx = (Math.random() - 0.5) * 70;
    const s = 1.3 + Math.random() * 0.7;
    const r = (Math.random() - 0.5) * 40;
    el.animate(
      [
        { transform: `translate(${x}px,${y}px) scale(.2)`, opacity: 0 },
        {
          transform: `translate(${x + dx * 0.3}px,${y - 18}px) scale(${s}) rotate(${r * 0.4}deg)`,
          opacity: 1,
          offset: 0.25,
        },
        {
          transform: `translate(${x + dx}px,${y - 78}px) scale(${s * 0.85}) rotate(${r}deg)`,
          opacity: 0,
        },
      ],
      { duration: 1500, easing: "cubic-bezier(.2,.7,.4,1)" },
    ).onfinish = () => el.remove();
  }

  on(head, "pointermove", (e) => {
    if (hold !== null) return;
    const p = toSvg(e.clientX, e.clientY);
    if (lastPt) {
      const dx = p.x - lastPt.x;
      const dy = p.y - lastPt.y;
      petEnergy = Math.min(petEnergy + Math.hypot(dx, dy) * 1.6, 420);
      const dir = Math.abs(dx) > 1.5 ? Math.sign(dx) : 0;
      if (dir && lastDir && dir !== lastDir) stroke(p.x, dir);
      if (dir) lastDir = dir;
      if (mode === "pet") lastPetX = p.x;
    }
    lastPt = p;
  });
  on(head, "pointerleave", () => {
    lastPt = null;
    lastDir = 0;
  });
  on(head, "pointerdown", (e) => {
    if (
      e.pointerType !== "mouse" &&
      typeof head.setPointerCapture === "function"
    ) {
      head.setPointerCapture(e.pointerId);
    }
  });

  let petTimer: number | null = null;
  function pet() {
    if (petTimer !== null) window.clearInterval(petTimer);
    let n = 0;
    petTimer = window.setInterval(() => {
      petEnergy = Math.min(petEnergy + 70, 420);
      stroke(165 + (n % 2) * 30, n % 2 ? 1 : -1);
      n += 1;
      if (n > 14 && petTimer !== null) {
        window.clearInterval(petTimer);
        petTimer = null;
      }
    }, 170);
  }

  let blinkT = 0;
  let nextBlink = 2.5;
  let last = performance.now();
  let raf = 0;

  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    for (const [name, s] of Object.entries(springs)) {
      if (falling && name === "dy") continue;
      for (let i = 0; i < 2; i += 1) {
        const h = dt / 2;
        s.v += (s.k * (s.t - s.x) - s.c * s.v) * h;
        s.x += s.v * h;
      }
    }

    if (falling && springs.dy) {
      const y = springs.dy;
      y.v += 1600 * dt;
      y.x += y.v * dt;
      if (y.x >= y.t) {
        y.x = y.t;
        y.v = y.v > 140 ? -y.v * 0.38 : 0;
      }
    }

    petEnergy *= Math.exp(-dt * 1.5);
    if (mode !== "pet" && petEnergy > 150 && hold === null) startPet();
    else if (mode === "pet" && petEnergy < 28) endPet();

    if (mode === "pet") {
      heartT -= dt;
      if (heartT <= 0) {
        heart(lastPetX + (Math.random() - 0.5) * 50, 92);
        heartT = 0.32 + Math.random() * 0.25;
      }
    }

    if (mode === "think") {
      thinkT += dt;
      if (thinkT > THINK_DART_S) {
        thinkT = 0;
        thinkDir = -thinkDir;
        look(0.8 * thinkDir, -0.95 + (thinkDir < 0 ? 0.35 : 0), -5 * thinkDir);
      }
      set("dr", Math.sin(now / 260) * 14);
    }

    nextBlink -= dt;
    if (
      nextBlink <= 0 &&
      (mode === "idle" ||
        mode === "email" ||
        mode === "wrong" ||
        mode === "peek" ||
        mode === "think" ||
        mode === "hum" ||
        mode === "exhale")
    ) {
      blinkT = 0.16;
      nextBlink = 2.4 + Math.random() * 3.2;
    }
    blinkT = Math.max(0, blinkT - dt);
    const blink = blinkT > 0 ? Math.abs(blinkT - 0.08) / 0.08 : 1;

    const S = (n: string) => springs[n]?.x ?? 0;
    lean.style.transform = `skewX(${S("lean")}deg)`;
    pose.style.transform = `translateY(${-S("rise")}px) scale(${S("sx")},${S("sy")})`;
    face.style.transform = `translate(${S("fx")}px,${S("fy")}px)`;
    eyes.forEach((e, i) => {
      const open =
        clamp(i ? S("openR") : S("openL"), 0, 1.2) * Math.max(blink, 0.06);
      e.ball.style.transform = `scaleY(${Math.max(open, 0.001)})`;
      e.pupil.style.transform = `translate(${S("px")}px,${S("py")}px)`;
      e.lid.style.transform = `translateY(${i ? S("lidR") : S("lidL")}px)`;
    });
    const m = [0, 1, 2, 3, 4, 5].map((i) => S(`m${i}`).toFixed(2));
    mouth.setAttribute(
      "d",
      `M${m[0]} ${m[1]} Q${m[2]} ${m[3]} ${m[4]} ${m[5]}`,
    );
    dot.style.transform = `translate(${S("dx")}px,${S("dy")}px) rotate(${S("dr")}deg)`;
    raf = window.requestAnimationFrame(frame);
  }

  setMode("idle");
  look(0.35, 0.1, -1.4);
  raf = window.requestAnimationFrame(frame);

  return {
    el: svg,
    get mode() {
      return mode;
    },
    setMode: (m) => setMode(m),
    success,
    wrong,
    reset,
    pet,
    hum,
    breathe,
    lookAt,
    bindLogin,
    destroy() {
      window.cancelAnimationFrame(raf);
      if (hold !== null) window.clearTimeout(hold);
      if (petTimer !== null) window.clearInterval(petTimer);
      cleanups.forEach((fn) => fn());
      svg.remove();
    },
  };
}
