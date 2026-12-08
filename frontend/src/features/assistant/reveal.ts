import type * as React from "react";

/**
 * Delay for one `.notta-reveal` part of the panel, so the parts arrive one
 * after another as it opens (see `index.css`).
 */
export const revealDelay = (ms: number) =>
  ({ "--notta-reveal-delay": `${ms}ms` }) as React.CSSProperties;
