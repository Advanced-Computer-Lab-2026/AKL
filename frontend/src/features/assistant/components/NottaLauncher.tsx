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
 * The small blinking face, with an "Ask No'ta" label that slides out on hover
 * or keyboard focus (and while he has news), so at rest the button is a small
 * circle that covers as little of the page as possible. It has no fill of its
 * own: it is the closed look of the dock's morphing box, which draws the pill.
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
      // Named here: Chrome leaves the zero-width label out of the computed name.
      aria-label={hasNews ? "Ask No'ta, new message" : "Ask No'ta"}
      aria-expanded={isOpen}
      aria-controls={panelId}
      inert={isOpen}
      onClick={onOpen}
      data-expanded={hasNews}
      className={cn(
        "notta-launcher group flex min-h-13 min-w-13 shrink-0 cursor-pointer items-center justify-center rounded-[inherit] px-1.5 py-1.5 font-semibold transition-[padding] duration-200 hover:pe-4 focus-visible:pe-4 data-[expanded=true]:pe-4 motion-reduce:transition-none whitespace-nowrap text-(--notta-stage-foreground) outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset",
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
      {/* 0fr to 1fr animates the label's width; the button's aria-label names it. */}
      <span aria-hidden="true" className="grid grid-cols-[0fr] opacity-0 transition-[grid-template-columns,opacity,padding] duration-200 group-hover:grid-cols-[1fr] group-hover:ps-2 group-hover:opacity-100 group-focus-visible:grid-cols-[1fr] group-focus-visible:ps-2 group-focus-visible:opacity-100 group-data-[expanded=true]:grid-cols-[1fr] group-data-[expanded=true]:ps-2 group-data-[expanded=true]:opacity-100 motion-reduce:transition-none">
        <span className="min-w-0 overflow-hidden">Ask No&apos;ta</span>
      </span>
    </button>
  );
}
