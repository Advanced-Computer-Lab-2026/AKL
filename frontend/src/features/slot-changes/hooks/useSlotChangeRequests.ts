import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { fetchSlotChangeRequests } from "../api";
import type { SlotChangeListMeta, SlotChangeRow } from "../types";

const FALLBACK_MESSAGE = "Couldn't load the slot-change requests. Try again.";

interface Loaded {
  key: string;
  requests: SlotChangeRow[];
  meta: SlotChangeListMeta;
}

/**
 * Loads one page of the list for a query (from `buildSlotChangeQuery`). While
 * the next page or filter result loads, the previous result stays on screen
 * ("refreshing"), so the filter dropdowns and the layout don't jump.
 */
export function useSlotChangeRequests(query: string) {
  const { token } = useAuth();
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const [failure, setFailure] = React.useState<{
    key: string;
    message: string;
  } | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const key = `${query}#${attempt}`;

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchSlotChangeRequests(token, query)
      .then(({ items, meta }) => {
        if (!isCancelled) setLoaded({ key, requests: items, meta });
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        setFailure({
          key,
          message: error instanceof ApiError ? error.message : FALLBACK_MESSAGE,
        });
      });

    return () => {
      isCancelled = true;
    };
  }, [token, query, key]);

  const status: "loading" | "refreshing" | "ready" | "error" =
    failure?.key === key
      ? "error"
      : loaded?.key === key
        ? "ready"
        : loaded
          ? "refreshing"
          : "loading";

  return {
    status,
    requests: loaded?.requests ?? [],
    meta: loaded?.meta ?? null,
    errorMessage: failure?.key === key ? failure.message : null,
    retry: () => setAttempt((current) => current + 1),
  };
}
