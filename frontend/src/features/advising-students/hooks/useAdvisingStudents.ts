import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import {
  fetchAdvisingStudents,
  type AdvisingScope,
  type AdvisingStudent,
  type AdvisingStudentsMeta,
} from "../api";

const FALLBACK_MESSAGE = "Couldn't load the advising students. Try again.";

interface Loaded {
  key: string;
  students: AdvisingStudent[];
  meta: AdvisingStudentsMeta;
}

/**
 * Loads one page of one view. While the next page or view loads, the previous
 * result stays on screen ("refreshing") so the layout doesn't jump.
 */
export function useAdvisingStudents(
  scope: AdvisingScope,
  page: number,
  search: string,
) {
  const { token } = useAuth();
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);
  const [failure, setFailure] = React.useState<{
    key: string;
    message: string;
  } | null>(null);
  const [attempt, setAttempt] = React.useState(0);
  const key = `${scope}:${page}:${search}:${attempt}`;

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchAdvisingStudents(token, { scope, page, search })
      .then(({ items, meta }) => {
        if (!isCancelled) setLoaded({ key, students: items, meta });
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
  }, [token, scope, page, search, key]);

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
    students: loaded?.students ?? [],
    meta: loaded?.meta ?? null,
    errorMessage: failure?.key === key ? failure.message : null,
    retry: () => setAttempt((current) => current + 1),
  };
}
