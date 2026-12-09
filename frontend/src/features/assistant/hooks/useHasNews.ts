import * as React from "react";

import {
  POPUPS_DISABLED_STORAGE_KEY,
  POPUPS_PREFERENCE_EVENT,
} from "../tools";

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
  const [popupsDisabled, setPopupsDisabled] = React.useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(POPUPS_DISABLED_STORAGE_KEY) === "true";
  });

  React.useEffect(() => {
    const syncPreference = () => {
      setPopupsDisabled(
        window.localStorage.getItem(POPUPS_DISABLED_STORAGE_KEY) === "true",
      );
    };
    window.addEventListener(POPUPS_PREFERENCE_EVENT, syncPreference);
    return () => {
      window.removeEventListener(POPUPS_PREFERENCE_EVENT, syncPreference);
    };
  }, []);

  React.useEffect(() => {
    const t = window.setTimeout(() => setIsHelloDue(true), HELLO_PEEK_DELAY_MS);
    return () => window.clearTimeout(t);
  }, []);

  const hasNews =
    !popupsDisabled &&
    !isOpen &&
    (hasOpened ? entryCount > seenCount : isHelloDue);

  /** Call when the panel closes: everything in it so far has been seen. */
  const markSeen = () => setSeenCount(entryCount);

  return { hasNews, markSeen };
}
