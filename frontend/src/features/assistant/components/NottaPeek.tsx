interface NottaPeekProps {
  isVisible: boolean;
}

/**
 * No'ta peeking over the top edge of the launcher when he has something new to
 * say. He hides behind the button (the box clips him) and pops up when visible.
 */
export function NottaPeek({ isVisible }: NottaPeekProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute end-6 bottom-[calc(100%-0.5rem)] h-16 w-12 overflow-hidden"
    >
      <svg
        viewBox="0 -8 48 64"
        data-visible={isVisible}
        className="notta-peek size-full"
      >
        <rect
          x="8"
          y="14"
          width="32"
          height="60"
          rx="11"
          className="fill-(--khana-body)"
        />
        <g className="notta-blink">
          <circle cx="18" cy="30" r="5.4" className="fill-(--khana-eye)" />
          <circle cx="30" cy="30" r="5.4" className="fill-(--khana-eye)" />
          <g className="notta-peek-glance">
            <circle cx="18" cy="30.5" r="2.5" className="fill-(--khana-ink)" />
            <circle cx="30" cy="30.5" r="2.5" className="fill-(--khana-ink)" />
          </g>
        </g>
        <rect
          x="-4"
          y="-4"
          width="8"
          height="8"
          rx="1.8"
          transform="translate(24 5) rotate(45)"
          className="fill-(--khana-dot)"
        />
      </svg>
    </div>
  );
}
