export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface PdfColors {
  paper: Rgb;
  text: Rgb;
  muted: Rgb;
  line: Rgb;
  header: Rgb;
  headerText: Rgb;
  /** Course colours, matching the on-screen timetable (slot 1-3). */
  slot: Record<1 | 2 | 3, { fill: Rgb; text: Rgb }>;
}

const TOKENS = {
  paper: "--card",
  text: "--foreground",
  muted: "--muted-foreground",
  line: "--border",
  header: "--primary",
  headerText: "--primary-foreground",
  fill1: "--course-1",
  text1: "--course-1-foreground",
  fill2: "--course-2",
  text2: "--course-2-foreground",
  fill3: "--course-3",
  text3: "--course-3-foreground",
} as const;

/**
 * Reads the theme's colour tokens as plain RGB, which is what a PDF needs.
 * The tokens are modern CSS colours (oklch, color-mix), so each one is
 * resolved by the browser and then drawn onto a 1x1 canvas to read back sRGB.
 * Always uses the default (espresso) palette, so the PDF looks the same on
 * paper whichever palette is selected on screen.
 */
export function resolvePdfColors(): PdfColors {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  const scope = document.createElement("div");
  scope.dataset.palette = "espresso";
  scope.style.cssText =
    "position:absolute;visibility:hidden;pointer-events:none";
  document.body.appendChild(scope);

  const read = (token: string): Rgb => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = `var(${token})`;
    scope.appendChild(probe);
    const computed = getComputedStyle(probe).backgroundColor;
    if (!context) return { r: 0, g: 0, b: 0 };
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "#000";
    context.fillStyle = computed;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return { r, g, b };
  };

  try {
    const color = Object.fromEntries(
      Object.entries(TOKENS).map(([name, token]) => [name, read(token)]),
    ) as Record<keyof typeof TOKENS, Rgb>;

    return {
      paper: color.paper,
      text: color.text,
      muted: color.muted,
      line: color.line,
      header: color.header,
      headerText: color.headerText,
      slot: {
        1: { fill: color.fill1, text: color.text1 },
        2: { fill: color.fill2, text: color.text2 },
        3: { fill: color.fill3, text: color.text3 },
      },
    };
  } finally {
    scope.remove();
  }
}
