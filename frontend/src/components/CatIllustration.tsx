import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * A cat and a ball of yarn, drawn flat in the palette's own tokens so it
 * follows every palette and dark mode. Decorative: the text beside it says
 * what happened.
 *
 * - `sleeping`: curled up beside the yarn. Nothing to do, check back later.
 * - `lost`: awake, the thread ending loose. Page not found.
 */
export type CatVariant = "sleeping" | "lost";

interface CatIllustrationProps {
  variant?: CatVariant;
  className?: string;
}

const FUR = "var(--chart-3)";
// A shade deeper than the fur, for the tail and the back's stripes.
const FUR_DEEP = "color-mix(in oklab, var(--chart-3) 82%, var(--foreground))";
const YARN = "var(--chart-1)";
const YARN_LINE = "color-mix(in oklab, var(--chart-1) 70%, var(--foreground))";
const INK = "var(--foreground)";
const EAR = "var(--jd-apricot-200, var(--chart-2))";

export function CatIllustration({
  variant = "sleeping",
  className,
}: CatIllustrationProps) {
  const clipId = React.useId();
  const isAsleep = variant === "sleeping";

  return (
    <svg
      viewBox="0 0 240 160"
      aria-hidden="true"
      focusable="false"
      className={cn("h-auto w-52 sm:w-64", className)}
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="174" cy="112" r="28" />
        </clipPath>
      </defs>

      {/* The floor */}
      <ellipse
        cx="120"
        cy="144"
        rx="96"
        ry="7"
        fill="var(--border)"
        opacity="0.7"
      />

      {/* The thread: curled at the end while asleep, frayed when lost */}
      <path
        d={
          isAsleep
            ? "M199 122 C 216 126 224 140 208 143 C 194 146 190 134 202 135"
            : "M199 122 C 214 128 222 138 214 144 L 220 146 M214 144 L 218 139"
        }
        fill="none"
        stroke={YARN}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* The yarn ball */}
      <circle cx="174" cy="112" r="28" fill={YARN} />
      <g
        clipPath={`url(#${clipId})`}
        fill="none"
        stroke={YARN_LINE}
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      >
        <path d="M144 100 C 158 92 188 94 204 106" />
        <path d="M143 114 C 160 106 190 110 205 122" />
        <path d="M148 128 C 164 120 188 124 200 134" />
        <path d="M162 84 C 172 98 172 126 164 142" />
      </g>

      {/* The cat */}
      <g className={isAsleep ? "cat-breathe" : undefined}>
        <ellipse cx="94" cy="114" rx="60" ry="32" fill={FUR} />
        <path
          d="M88 86 L92 98 M102 85 L105 97 M116 87 L118 99"
          stroke={FUR_DEEP}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      </g>
      <path
        d="M142 128 C 152 142 122 148 96 144"
        fill="none"
        stroke={FUR_DEEP}
        strokeWidth="11"
        strokeLinecap="round"
      />
      {/* The paw nearest the yarn */}
      <ellipse cx="140" cy="124" rx="13" ry="7" fill={FUR} />

      {/* The head, ears first so the head covers their base */}
      <path d="M32 94 L32 70 L52 85 Z" fill={FUR} strokeLinejoin="round" />
      <path d="M72 94 L74 70 L56 84 Z" fill={FUR} strokeLinejoin="round" />
      <path d="M37 88 L37 77 L47 85 Z" fill={EAR} />
      <path d="M69 88 L70 77 L61 84 Z" fill={EAR} />
      <circle cx="53" cy="107" r="25" fill={FUR} />

      {isAsleep ? (
        <path
          d="M42 106 Q47 111 52 106 M58 106 Q63 111 68 106"
          fill="none"
          stroke={INK}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <g fill={INK}>
          <circle cx="45" cy="105" r="3" />
          <circle cx="65" cy="105" r="3" />
          <circle cx="46" cy="104" r="1" fill="var(--card)" />
          <circle cx="66" cy="104" r="1" fill="var(--card)" />
        </g>
      )}
      <path d="M52 112 L57 112 L54.5 115 Z" fill={EAR} />
      <path
        d="M54.5 115 L54.5 117 M54.5 117 Q51 120 48 118 M54.5 117 Q58 120 61 118"
        fill="none"
        stroke={INK}
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* What the cat is up to */}
      {isAsleep ? (
        <g
          fill="var(--muted-foreground)"
          fontFamily="var(--font-heading, serif)"
          fontWeight="600"
        >
          <text x="76" y="62" fontSize="16">
            z
          </text>
          <text x="88" y="48" fontSize="12" opacity="0.7">
            z
          </text>
        </g>
      ) : (
        <text
          x="48"
          y="58"
          fontSize="26"
          fontWeight="600"
          fontFamily="var(--font-heading, serif)"
          fill="var(--muted-foreground)"
        >
          ?
        </text>
      )}
    </svg>
  );
}
