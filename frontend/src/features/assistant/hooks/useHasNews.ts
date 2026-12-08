import * as React from "react";

/** How long after the page loads No'ta first peeks out to say hello. */
const HELLO_PEEK_DELAY_MS = 2500;

interface UseHasNewsOptions {
  isOpen: boolean;
  hasOpened: boolean;
  /** How many replies are in the conversation. */
  entryCount: number;
}

/**
 * Whether No'ta has something you have not seen: his hello before the panel is
 * first opened, or a reply that arrived while it was closed.
 */
export function useHasNews({
  isOpen,
  hasOpened,
  entryCount,
}: UseHasNewsOptions) {
  const [seenCount, setSeenCount] = React.useState(0);
  const [isHelloDue, setIsHelloDue] = React.useState(false);

  React.useEffect(() => {
    const t = window.setTimeout(() => setIsHelloDue(true), HELLO_PEEK_DELAY_MS);
    return () => window.clearTimeout(t);
  }, []);

  const hasNews = !isOpen && (hasOpened ? entryCount > seenCount : isHelloDue);

  /** Call when the panel closes: everything in it so far has been seen. */
  const markSeen = () => setSeenCount(entryCount);

  return { hasNews, markSeen };
}
