import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import {
  fetchGraduationCandidates,
  type GraduationCandidate,
  type GraduationCandidatesMeta,
} from "../api";

const FALLBACK_MESSAGE = "Couldn't load the students. Try again.";

interface Loaded {
  key: string;
  candidates: GraduationCandidate[];
  meta: GraduationCandidatesMeta;
}

/**
 * Loads one page of the students who may get a graduation plan. While the next
 * page or search result loads, the previous result stays on screen
 * ("refreshing") so the layout doesn't jump.
 */
export function useGraduationCandidates(
  search: string,
  page: number,
  pageSize: number,
) {
  const { token } = useAuth();
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const [failure, setFailure] = React.useState<{
    key: string;
    message: string;
  } | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const key = JSON.stringify([search, page, pageSize, attempt]);

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchGraduationCandidates(token, { search, page, pageSize })
      .then(({ items, meta }) => {
        if (!isCancelled) setLoaded({ key, candidates: items, meta });
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        const message =
          error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
        setFailure({ key, message });
      });

    return () => {
      isCancelled = true;
    };
  }, [token, search, page, pageSize, key]);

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
    candidates: loaded?.candidates ?? [],
    meta: loaded?.meta ?? null,
    errorMessage: failure?.key === key ? failure.message : null,
    retry: () => setAttempt((current) => current + 1),
  };
}
