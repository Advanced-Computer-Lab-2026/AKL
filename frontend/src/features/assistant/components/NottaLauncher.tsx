import * as React from "react";

import { cn } from "@/lib/utils";

interface NottaLauncherProps {
  ref: React.Ref<HTMLButtonElement>;
  /** The little face: No'ta flies out of it when the panel opens. */
  faceRef: React.Ref<SVGSVGElement>;
  isOpen: boolean;
  /** No'ta has something new to say (he is peeking out over the button). */
  hasNews: boolean;
  panelId: string;
  onOpen: () => void;
  className?: string;
}

/**
 * The "Ask No'ta" label and small blinking face. It has no fill of its own: it
 * is the closed look of the dock's morphing box, which draws the pill.
 */
export function NottaLauncher({
  ref,
  faceRef,
  isOpen,
  hasNews,
  panelId,
  onOpen,
  className,
}: NottaLauncherProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={isOpen}
      aria-controls={panelId}
      inert={isOpen}
      onClick={onOpen}
      className={cn(
        "notta-launcher flex min-h-13 shrink-0 cursor-pointer items-center gap-2 rounded-[inherit] py-1.5 ps-2 pe-4 font-semibold whitespace-nowrap text-(--notta-stage-foreground) outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset",
        className,
      )}
    >
      <svg
        ref={faceRef}
        viewBox="0 0 40 40"
        aria-hidden="true"
        className="size-9.5 shrink-0 overflow-visible"
      >
        <rect
          x="7"
          y="10"
          width="26"
          height="40"
          rx="9"
          className="fill-(--khana-body)"
        />
        <g className="notta-blink">
          <circle cx="15.5" cy="22" r="4.4" className="fill-(--khana-eye)" />
          <circle cx="24.5" cy="22" r="4.4" className="fill-(--khana-eye)" />
          <circle cx="16.3" cy="22.4" r="2" className="fill-(--khana-ink)" />
          <circle cx="25.3" cy="22.4" r="2" className="fill-(--khana-ink)" />
        </g>
        <path
          d="M16.5 29 Q20 32 23.5 29"
          fill="none"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="stroke-(--khana-ink)"
        />
        <rect
          x="-3.2"
          y="-3.2"
          width="6.4"
          height="6.4"
          rx="1.4"
          transform="translate(20 4) rotate(45)"
          className="fill-(--khana-dot)"
        />
      </svg>
      Ask No&apos;ta
      {hasNews && <span className="sr-only">, new message</span>}
    </button>
  );
}
