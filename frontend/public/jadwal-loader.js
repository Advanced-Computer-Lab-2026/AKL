/*!
 * Jadwal loading screen
 * Drop-in, no dependencies. Draws the Jadwal logo, then shows the
 * five-diamond "week" loader until you call JadwalLoader.finish().
 *
 * Usage (put this as the FIRST thing inside <body>):
 *   <script src="jadwal-loader.js"></script>
 *   ...
 *   // when your data is ready:
 *   JadwalLoader.finish();
 *
 * Options (all optional) — set them before the script tag:
 *   <script>window.JadwalLoaderOptions = { theme: "dark", lang: "ar" };</script>
 *
 *   theme        "light" | "dark" | "auto"   default: <html data-theme> if set, otherwise "light"
 *   lang         "en" | "ar"                 default: from <html lang>
 *   minDuration  ms the loader stays up at least, so the logo can finish drawing   default 1000
 *   messages     { en: [...], ar: [...] }    the rotating status lines
 *   loadFonts    true | false                inject the Google Fonts link if it isn't on the page   default true
 *   autoStart    true | false                show immediately when the script loads   default true
 */
(function () {
  "use strict";

  var DEFAULTS = {
    theme: null,
    lang: null,
    minDuration: 1000,
    loadFonts: true,
    autoStart: true,
    messages: {
      en: ["Syncing your classes…", "Finding your rooms…", "Checking deadlines…", "Laying out your week…"],
      ar: ["جارٍ مزامنة محاضراتك…", "جارٍ تحديد القاعات…", "جارٍ مراجعة المواعيد النهائية…", "جارٍ ترتيب أسبوعك…"]
    },
    doneText: { en: "All set", ar: "جاهز" }
  };

  var FONTS_HREF = "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@600&family=Noto+Naskh+Arabic:wght@600&display=swap";

  var CSS = [
    ".jl{--jl-cream:#F0EAD2;--jl-pale:#DDE5B6;--jl-sage:#ADC178;--jl-tan:#A98467;--jl-espresso:#45362D;--jl-card:#52423A;",
    "--jl-bg:var(--jl-cream);--jl-ink:var(--jl-espresso);--jl-dot:var(--jl-tan);--jl-idle:var(--jl-pale);",
    "--jl-track:rgba(69,54,45,.14);--jl-muted:rgba(69,54,45,.68);",
    "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:var(--jl-bg);",
    "transition:opacity .35s ease,transform .35s cubic-bezier(.2,.7,.2,1)}",
    ".jl[data-theme=dark]{--jl-bg:var(--jl-espresso);--jl-ink:var(--jl-cream);--jl-dot:var(--jl-sage);--jl-idle:var(--jl-card);",
    "--jl-track:rgba(240,234,210,.16);--jl-muted:rgba(240,234,210,.7)}",
    "@media (prefers-color-scheme:dark){.jl[data-theme=auto]{--jl-bg:var(--jl-espresso);--jl-ink:var(--jl-cream);--jl-dot:var(--jl-sage);",
    "--jl-idle:var(--jl-card);--jl-track:rgba(240,234,210,.16);--jl-muted:rgba(240,234,210,.7)}}",
    ".jl.jl-out{opacity:0;transform:translateY(-12px);pointer-events:none}",
    ".jl *{box-sizing:border-box}",
    ".jl-stack{display:flex;flex-direction:column;align-items:center;gap:clamp(28px,5vh,44px)}",
    ".jl-logo{width:clamp(200px,36vw,330px);height:auto;overflow:visible;display:block}",
    ".jl-ink{fill:var(--jl-ink)}",
    ".jl-stroke{fill:none;stroke:var(--jl-ink);stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 2;stroke-dashoffset:1;opacity:0}",
    ".jl-bar{transform-box:fill-box;transform-origin:0 50%;transform:scaleX(0)}",
    ".jl-dotj{fill:var(--jl-dot);transform-box:fill-box;transform-origin:50% 50%;opacity:0;transform:translateY(-26px) rotate(-180deg) scale(.2)}",
    ".jl-ch{transform-box:fill-box;transform-origin:50% 100%;opacity:0;transform:translateY(14px)}",
    ".jl-bar{animation:jl-bar .22s cubic-bezier(.6,0,.3,1) .05s forwards}",
    ".jl-stroke{animation:jl-draw .42s cubic-bezier(.55,.05,.25,1) .24s forwards}",
    ".jl-dotj{animation:jl-dot .34s cubic-bezier(.3,1.5,.5,1) .6s forwards}",
    ".jl-ch{animation:jl-rise .3s cubic-bezier(.2,.7,.2,1) calc(.64s + var(--i)*.04s) forwards}",
    "@keyframes jl-bar{to{transform:scaleX(1)}}",
    "@keyframes jl-draw{0%{opacity:1;stroke-dashoffset:1}100%{opacity:1;stroke-dashoffset:0}}",
    "@keyframes jl-dot{60%{opacity:1}100%{opacity:1;transform:none}}",
    "@keyframes jl-rise{to{opacity:1;transform:none}}",
    ".jl-progress{display:flex;flex-direction:column;align-items:center;gap:14px;opacity:0;transform:translateY(6px);animation:jl-rise .3s ease .9s forwards}",
    ".jl-week{position:relative;display:flex;gap:22px;padding:0 4px}",
    ".jl-week:before{content:'';position:absolute;left:0;right:0;top:50%;height:1px;background:var(--jl-track)}",
    ".jl-d{position:relative;width:11px;height:11px;border-radius:1.5px;background:var(--jl-idle);transform:rotate(45deg);",
    "animation:jl-pulse 1.4s cubic-bezier(.4,0,.2,1) infinite;animation-delay:calc(.95s + var(--i)*.11s)}",
    "@keyframes jl-pulse{0%{background:var(--jl-idle);transform:rotate(45deg) scale(1)}9%{background:var(--jl-dot);transform:rotate(45deg) scale(1.45)}",
    "20%{background:var(--jl-sage);transform:rotate(45deg) scale(1)}52%{background:var(--jl-sage);transform:rotate(45deg) scale(1)}",
    "68%{background:var(--jl-idle);transform:rotate(45deg) scale(1)}100%{background:var(--jl-idle);transform:rotate(45deg) scale(1)}}",
    ".jl-finishing .jl-d{animation:jl-fill .22s cubic-bezier(.3,1.4,.5,1) forwards;animation-delay:calc(var(--i)*.04s)}",
    "@keyframes jl-fill{0%{transform:rotate(45deg) scale(1)}50%{background:var(--jl-sage);transform:rotate(45deg) scale(1.35)}",
    "100%{background:var(--jl-sage);transform:rotate(45deg) scale(1)}}",
    ".jl-status{position:relative;height:1.6em;min-width:16em;margin:0;text-align:center;font:600 14px/1.6 'Source Sans 3',system-ui,sans-serif;",
    "letter-spacing:.02em;color:var(--jl-muted)}",
    ".jl[dir=rtl] .jl-status{font-family:'Noto Naskh Arabic','Source Sans 3',serif;letter-spacing:0}",
    ".jl-status span{position:absolute;inset:0;transition:opacity .22s ease,transform .22s ease}",
    ".jl-status span.jl-leave{opacity:0;transform:translateY(-6px)}",
    ".jl-status span.jl-enter{opacity:0;transform:translateY(6px)}",
    "@media (prefers-reduced-motion:reduce){.jl-bar,.jl-stroke,.jl-dotj,.jl-ch{animation-duration:.01s;animation-delay:0s}",
    ".jl-progress{animation-delay:.1s}.jl-d{animation:none}.jl-d:nth-child(-n+3){background:var(--jl-sage)}}"
  ].join("");

  var LOGO =
    '<svg class="jl-logo" viewBox="236 186 370 146" aria-hidden="true" focusable="false">' +
    '<path class="jl-ink jl-bar" d="M 276.99 194.32 L 322.41 194.32 C 326.82 194.32 329.02 196.52 329.02 200.93 L 329.02 209.18 L 291.03 209.18 C 284.42 209.18 280.02 211.66 277.82 216.62 C 276.71 218.82 275.34 219.64 273.69 219.09 C 272.04 218.54 271.21 217.17 271.21 214.96 L 271.21 201.75 C 271.21 196.80 273.14 194.32 276.99 194.32 Z"/>' +
    '<path class="jl-stroke" pathLength="1" stroke-width="20" transform="matrix(0.825872 0 0 0.825872 269.55672 194.318686)" d="M 62 12 L 62 100 C 62 134 42 148 12 148 C -4 148 -16 142 -24 132"/>' +
    '<path class="jl-dotj" d="M 292.68 262.04 L 303.42 273.60 L 292.68 285.16 L 281.95 273.60 Z"/>' +
    '<g class="jl-ink"><g class="jl-ch" style="--i:0"><path transform="translate(335.15 325.48)" d="M 32.96 -5.46 L 32.96 -6.00 L 32.30 -5.40 L 32.30 -43.41 C 32.30 -46.23 31.71 -48.39 30.55 -49.90 C 29.38 -51.41 27.70 -52.17 25.50 -52.17 C 23.03 -52.17 21.19 -51.55 19.98 -50.32 C 18.77 -49.08 18.16 -47.69 18.16 -46.15 L 18.16 -41.36 C 18.16 -39.40 17.47 -37.75 16.09 -36.40 C 14.70 -35.05 12.92 -34.38 10.76 -34.38 C 9.22 -34.38 7.95 -34.84 6.95 -35.78 C 5.95 -36.72 5.45 -38.13 5.45 -40.01 C 5.45 -42.07 6.27 -44.09 7.91 -46.08 C 9.56 -48.08 12 -49.73 15.23 -51.04 C 18.47 -52.34 22.46 -53 27.19 -53 C 33.66 -53 38.48 -51.64 41.67 -48.94 C 44.86 -46.23 46.46 -42.41 46.46 -37.47 L 46.46 -6.86 C 46.46 -5.48 46.70 -4.48 47.18 -3.87 C 47.67 -3.25 48.26 -2.94 48.98 -2.94 C 49.67 -2.94 50.29 -3.16 50.85 -3.60 C 51.41 -4.04 51.76 -4.75 51.89 -5.75 C 51.91 -5.90 51.95 -6.00 52.01 -6.05 C 52.07 -6.10 52.13 -6.13 52.19 -6.13 C 52.30 -6.13 52.37 -6.10 52.41 -6.05 C 52.45 -6.00 52.48 -5.90 52.48 -5.75 C 52.48 -5.02 52.14 -4.12 51.46 -3.05 C 50.77 -1.98 49.67 -1.03 48.14 -0.19 C 46.61 0.64 44.56 1.06 42.00 1.06 C 38.85 1.06 36.56 0.44 35.12 -0.77 C 33.68 -1.99 32.96 -3.55 32.96 -5.46 Z M 2.47 -11.46 C 2.47 -15.73 4.25 -19.17 7.79 -21.78 C 11.33 -24.39 16.94 -25.69 24.63 -25.69 C 27.06 -25.69 29.05 -25.45 30.60 -24.98 C 32.14 -24.50 33.57 -23.91 34.89 -23.19 L 34.45 -22.76 C 33.11 -23.41 31.75 -23.91 30.37 -24.26 C 28.98 -24.62 27.42 -24.80 25.69 -24.80 C 22.75 -24.80 20.49 -23.81 18.91 -21.85 C 17.33 -19.88 16.54 -17.10 16.54 -13.51 C 16.54 -10.05 17.30 -7.42 18.82 -5.62 C 20.35 -3.82 22.34 -2.92 24.80 -2.92 C 26.42 -2.92 28.04 -3.31 29.63 -4.10 C 31.23 -4.88 32.55 -5.99 33.61 -7.43 L 34.25 -7.05 C 32.55 -4.42 30.19 -2.40 27.19 -1.00 C 24.18 0.38 20.93 1.08 17.46 1.08 C 13.03 1.08 9.42 -0.08 6.64 -2.42 C 3.86 -4.77 2.47 -7.78 2.47 -11.46 Z M 2.47 -11.46 "/></g> <g class="jl-ch" style="--i:1"><path transform="translate(386.78 325.48)" d="M 40.05 -6.78 L 40.05 -81.00 C 40.05 -81.24 39.99 -81.42 39.87 -81.56 C 39.76 -81.69 39.55 -81.76 39.26 -81.76 L 35.42 -81.76 C 35.25 -81.76 35.11 -81.80 35.03 -81.88 C 34.95 -81.97 34.91 -82.06 34.91 -82.17 C 34.91 -82.32 34.95 -82.42 35.05 -82.48 C 35.14 -82.54 35.26 -82.59 35.40 -82.63 L 52.31 -87.34 C 52.67 -87.44 52.92 -87.51 53.06 -87.53 C 53.20 -87.55 53.34 -87.57 53.50 -87.57 C 53.71 -87.57 53.87 -87.50 53.98 -87.36 C 54.08 -87.23 54.14 -87.07 54.14 -86.88 L 54.14 -3.25 C 54.14 -2.73 54.25 -2.32 54.48 -2.01 C 54.70 -1.69 55.06 -1.49 55.55 -1.39 L 58.79 -0.83 C 59.03 -0.81 59.19 -0.76 59.28 -0.67 C 59.36 -0.59 59.40 -0.49 59.40 -0.37 C 59.40 -0.26 59.36 -0.17 59.28 -0.10 C 59.19 -0.03 59.07 0 58.91 0 L 41.61 0 C 41.10 0 40.72 -0.14 40.45 -0.42 C 40.19 -0.70 40.05 -1.14 40.05 -1.72 Z M 2.65 -24.38 C 2.65 -30.26 3.75 -35.33 5.95 -39.60 C 8.15 -43.87 11.10 -47.17 14.81 -49.48 C 18.53 -51.79 22.66 -52.95 27.21 -52.95 C 31.08 -52.95 34.26 -52.20 36.76 -50.70 C 39.25 -49.20 41.26 -47.12 42.79 -44.45 L 41.68 -43.93 C 40.59 -46.15 39.11 -47.90 37.23 -49.17 C 35.34 -50.44 33.10 -51.08 30.5 -51.08 C 27.96 -51.08 25.67 -50.26 23.63 -48.60 C 21.58 -46.94 19.96 -44.26 18.75 -40.54 C 17.55 -36.82 16.95 -31.87 16.95 -25.68 C 16.95 -20.20 17.46 -15.70 18.5 -12.19 C 19.53 -8.69 20.95 -6.10 22.78 -4.42 C 24.60 -2.75 26.71 -1.91 29.10 -1.91 C 31.05 -1.91 33.04 -2.46 35.10 -3.56 C 37.15 -4.66 39.11 -6.46 40.97 -8.96 L 41.63 -8.23 C 38.81 -4.82 36.06 -2.39 33.38 -0.96 C 30.70 0.46 27.71 1.17 24.41 1.17 C 20.16 1.17 16.40 0.15 13.12 -1.90 C 9.85 -3.96 7.28 -6.90 5.43 -10.73 C 3.58 -14.56 2.65 -19.11 2.65 -24.38 Z M 2.65 -24.38 "/></g> <g class="jl-ch" style="--i:2"><path transform="translate(444.42 325.48)" d="M 27.23 0 L 21.53 0 C 21.22 0 20.98 -0.06 20.80 -0.18 C 20.62 -0.30 20.48 -0.51 20.37 -0.82 L 4.55 -48.51 C 4.35 -49.18 4.06 -49.66 3.69 -49.95 C 3.33 -50.24 2.83 -50.44 2.21 -50.54 L -0.18 -50.98 C -0.38 -51.03 -0.51 -51.08 -0.59 -51.16 C -0.67 -51.23 -0.70 -51.30 -0.70 -51.39 C -0.70 -51.54 -0.66 -51.64 -0.57 -51.69 C -0.49 -51.74 -0.38 -51.77 -0.26 -51.77 L 25.22 -51.77 C 25.39 -51.77 25.51 -51.74 25.59 -51.68 C 25.67 -51.62 25.72 -51.51 25.72 -51.37 C 25.72 -51.28 25.67 -51.21 25.59 -51.14 C 25.51 -51.08 25.35 -51.01 25.13 -50.95 L 22.01 -50.44 C 20.89 -50.27 20.20 -49.88 19.93 -49.26 C 19.67 -48.64 19.69 -47.83 20.02 -46.81 L 31.25 -12.05 L 28.31 -4.48 L 41.25 -46.08 L 42.25 -45.58 L 28.26 -0.70 C 28.20 -0.48 28.08 -0.30 27.89 -0.18 C 27.70 -0.06 27.48 0 27.23 0 Z M 60.57 0 L 54.85 0 C 54.57 0 54.33 -0.07 54.14 -0.21 C 53.94 -0.36 53.79 -0.58 53.69 -0.89 L 38.19 -48.18 C 37.94 -48.99 37.64 -49.57 37.32 -49.93 C 36.98 -50.28 36.58 -50.5 36.12 -50.57 L 34.27 -50.93 C 34.03 -50.99 33.85 -51.06 33.76 -51.13 C 33.66 -51.20 33.61 -51.29 33.61 -51.39 C 33.61 -51.64 33.78 -51.77 34.10 -51.77 L 59.28 -51.77 C 59.63 -51.77 59.80 -51.63 59.80 -51.37 C 59.80 -51.26 59.76 -51.18 59.68 -51.10 C 59.60 -51.03 59.43 -50.97 59.19 -50.91 L 55.61 -50.15 C 54.37 -49.90 53.63 -49.55 53.38 -49.09 C 53.14 -48.63 53.16 -47.98 53.43 -47.12 L 64.70 -11.75 L 61.50 -3.96 L 73.89 -43.96 C 74.49 -45.83 74.55 -47.32 74.07 -48.41 C 73.58 -49.49 72.60 -50.16 71.12 -50.42 L 68.24 -50.95 C 68.01 -51.01 67.85 -51.08 67.77 -51.14 C 67.69 -51.21 67.65 -51.29 67.65 -51.39 C 67.65 -51.54 67.69 -51.64 67.78 -51.69 C 67.86 -51.74 67.98 -51.77 68.12 -51.77 L 81.48 -51.77 C 81.67 -51.77 81.81 -51.74 81.89 -51.68 C 81.98 -51.62 82.02 -51.51 82.02 -51.37 C 82.02 -51.26 81.98 -51.18 81.89 -51.10 C 81.81 -51.03 81.66 -50.97 81.43 -50.91 L 80.03 -50.42 C 78.95 -50.05 77.98 -49.30 77.14 -48.19 C 76.28 -47.08 75.58 -45.62 75.01 -43.79 L 61.66 -0.80 C 61.58 -0.52 61.44 -0.32 61.25 -0.19 C 61.07 -0.06 60.83 0 60.57 0 Z M 60.57 0 "/></g> <g class="jl-ch" style="--i:3"><path transform="translate(521.55 325.48)" d="M 32.96 -5.46 L 32.96 -6.00 L 32.30 -5.40 L 32.30 -43.41 C 32.30 -46.23 31.71 -48.39 30.55 -49.90 C 29.38 -51.41 27.70 -52.17 25.50 -52.17 C 23.03 -52.17 21.19 -51.55 19.98 -50.32 C 18.77 -49.08 18.16 -47.69 18.16 -46.15 L 18.16 -41.36 C 18.16 -39.40 17.47 -37.75 16.09 -36.40 C 14.70 -35.05 12.92 -34.38 10.76 -34.38 C 9.22 -34.38 7.95 -34.84 6.95 -35.78 C 5.95 -36.72 5.45 -38.13 5.45 -40.01 C 5.45 -42.07 6.27 -44.09 7.91 -46.08 C 9.56 -48.08 12 -49.73 15.23 -51.04 C 18.47 -52.34 22.46 -53 27.19 -53 C 33.66 -53 38.48 -51.64 41.67 -48.94 C 44.86 -46.23 46.46 -42.41 46.46 -37.47 L 46.46 -6.86 C 46.46 -5.48 46.70 -4.48 47.18 -3.87 C 47.67 -3.25 48.26 -2.94 48.98 -2.94 C 49.67 -2.94 50.29 -3.16 50.85 -3.60 C 51.41 -4.04 51.76 -4.75 51.89 -5.75 C 51.91 -5.90 51.95 -6.00 52.01 -6.05 C 52.07 -6.10 52.13 -6.13 52.19 -6.13 C 52.30 -6.13 52.37 -6.10 52.41 -6.05 C 52.45 -6.00 52.48 -5.90 52.48 -5.75 C 52.48 -5.02 52.14 -4.12 51.46 -3.05 C 50.77 -1.98 49.67 -1.03 48.14 -0.19 C 46.61 0.64 44.56 1.06 42.00 1.06 C 38.85 1.06 36.56 0.44 35.12 -0.77 C 33.68 -1.99 32.96 -3.55 32.96 -5.46 Z M 2.47 -11.46 C 2.47 -15.73 4.25 -19.17 7.79 -21.78 C 11.33 -24.39 16.94 -25.69 24.63 -25.69 C 27.06 -25.69 29.05 -25.45 30.60 -24.98 C 32.14 -24.50 33.57 -23.91 34.89 -23.19 L 34.45 -22.76 C 33.11 -23.41 31.75 -23.91 30.37 -24.26 C 28.98 -24.62 27.42 -24.80 25.69 -24.80 C 22.75 -24.80 20.49 -23.81 18.91 -21.85 C 17.33 -19.88 16.54 -17.10 16.54 -13.51 C 16.54 -10.05 17.30 -7.42 18.82 -5.62 C 20.35 -3.82 22.34 -2.92 24.80 -2.92 C 26.42 -2.92 28.04 -3.31 29.63 -4.10 C 31.23 -4.88 32.55 -5.99 33.61 -7.43 L 34.25 -7.05 C 32.55 -4.42 30.19 -2.40 27.19 -1.00 C 24.18 0.38 20.93 1.08 17.46 1.08 C 13.03 1.08 9.42 -0.08 6.64 -2.42 C 3.86 -4.77 2.47 -7.78 2.47 -11.46 Z M 2.47 -11.46 "/></g> <g class="jl-ch" style="--i:4"><path transform="translate(573.19 325.48)" d="M 21.99 -86.88 L 21.99 -3.25 C 21.99 -2.73 22.10 -2.32 22.32 -2.01 C 22.55 -1.69 22.91 -1.49 23.41 -1.39 L 26.64 -0.83 C 26.88 -0.81 27.04 -0.76 27.12 -0.67 C 27.21 -0.59 27.25 -0.49 27.25 -0.37 C 27.25 -0.26 27.21 -0.17 27.12 -0.10 C 27.04 -0.03 26.92 0 26.75 0 L 2.99 0 C 2.88 0 2.78 -0.03 2.69 -0.10 C 2.59 -0.17 2.54 -0.26 2.54 -0.37 C 2.54 -0.48 2.60 -0.58 2.71 -0.67 C 2.83 -0.77 3.02 -0.84 3.30 -0.88 L 6.48 -1.39 C 7.00 -1.49 7.37 -1.69 7.58 -2.01 C 7.79 -2.32 7.90 -2.72 7.90 -3.21 L 7.90 -81.00 C 7.90 -81.24 7.84 -81.42 7.72 -81.56 C 7.60 -81.69 7.40 -81.76 7.11 -81.76 L 3.28 -81.76 C 3.09 -81.76 2.96 -81.80 2.88 -81.88 C 2.80 -81.97 2.76 -82.06 2.76 -82.17 C 2.76 -82.32 2.80 -82.42 2.90 -82.48 C 2.99 -82.54 3.11 -82.59 3.25 -82.63 L 20.16 -87.34 C 20.52 -87.44 20.77 -87.51 20.91 -87.53 C 21.05 -87.55 21.19 -87.57 21.35 -87.57 C 21.56 -87.57 21.72 -87.50 21.83 -87.36 C 21.93 -87.23 21.99 -87.07 21.99 -86.88 Z M 21.99 -86.88 "/></g></g></svg>';

  var el = null, statusEl = null, msgTimer = null, startedAt = 0, finishing = null, opts = null, prevOverflow = "";

  function merge(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }

  function injectOnce(id, make) {
    if (!document.getElementById(id)) { var n = make(); n.id = id; document.head.appendChild(n); }
  }

  function setMessage(text, instant) {
    if (!statusEl) return;
    var olds = statusEl.querySelectorAll("span");
    var next = document.createElement("span");
    next.textContent = text;
    if (instant || olds.length === 0) {
      statusEl.innerHTML = "";
      statusEl.appendChild(next);
      return;
    }
    for (var k = 0; k < olds.length; k++) {
      (function (oldSpan) {
        if (oldSpan.className === "jl-leave" || oldSpan.className === "jl-enter") {
          if (oldSpan.parentNode) oldSpan.parentNode.removeChild(oldSpan);
          return;
        }
        oldSpan.className = "jl-leave";
        setTimeout(function () {
          if (oldSpan.parentNode) oldSpan.parentNode.removeChild(oldSpan);
        }, 240);
      })(olds[k]);
    }
    next.className = "jl-enter";
    statusEl.appendChild(next);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (next.className === "jl-enter") next.className = "";
      });
    });
  }

  function start(userOpts) {
    if (el) return JadwalLoader;
    opts = merge(merge(DEFAULTS, window.JadwalLoaderOptions), userOpts);
    var html = document.documentElement;
    var lang = opts.lang || ((html.lang || "").toLowerCase().indexOf("ar") === 0 ? "ar" : "en");
    var theme = opts.theme || html.getAttribute("data-theme") || "light";
    var msgs = (opts.messages && opts.messages[lang]) || DEFAULTS.messages[lang];

    injectOnce("jadwal-loader-css", function () { var s = document.createElement("style"); s.textContent = CSS; return s; });
    if (opts.loadFonts) injectOnce("jadwal-loader-fonts", function () {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = FONTS_HREF; return l;
    });

    el = document.createElement("div");
    el.className = "jl";
    el.setAttribute("data-theme", theme);
    el.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-busy", "true");
    el.setAttribute("aria-label", lang === "ar" ? "جارٍ تحميل جدول" : "Loading Jadwal");
    el.innerHTML =
      '<div class="jl-stack">' + LOGO +
      '<div class="jl-progress"><div class="jl-week" aria-hidden="true">' +
      '<i class="jl-d" style="--i:0"></i><i class="jl-d" style="--i:1"></i><i class="jl-d" style="--i:2"></i><i class="jl-d" style="--i:3"></i><i class="jl-d" style="--i:4"></i>' +
      '</div><p class="jl-status"></p></div></div>';
    statusEl = el.querySelector(".jl-status");

    (document.body || html).appendChild(el);
    if (document.body) { prevOverflow = document.body.style.overflow; document.body.style.overflow = "hidden"; }
    startedAt = Date.now();

    var i = 0;
    setMessage(msgs[0], true);
    msgTimer = setInterval(function () { i = (i + 1) % msgs.length; setMessage(msgs[i]); }, 1100);
    el._lang = lang;
    return JadwalLoader;
  }

  function finish() {
    if (!el) return Promise.resolve();
    if (finishing) return finishing;
    clearInterval(msgTimer);
    msgTimer = null;
    var wait = Math.max(0, (opts.minDuration || 0) - (Date.now() - startedAt));
    finishing = new Promise(function (resolve) {
      setTimeout(function () {
        clearInterval(msgTimer);
        if (!el) { resolve(); return; }
        el.classList.add("jl-finishing");
        setMessage(opts.doneText[el._lang] || DEFAULTS.doneText[el._lang]);
        setTimeout(function () {
          if (!el) { resolve(); return; }
          el.classList.add("jl-out");
          el.setAttribute("aria-busy", "false");
          if (document.body) document.body.style.overflow = prevOverflow;
          setTimeout(function () {
            if (el && el.parentNode) el.parentNode.removeChild(el);
            el = null; finishing = null;
            resolve();
          }, 360);
        }, 420);
      }, wait);
    });
    return finishing;
  }

  var JadwalLoader = { start: start, finish: finish, isActive: function () { return !!el; } };
  window.JadwalLoader = JadwalLoader;

  var o = window.JadwalLoaderOptions || {};
  if (o.autoStart !== false) start();
})();