import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import {
  fetchAdvisingStudents,
  type AdvisingFilterValues,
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
 * Loads one page of the list for the given filters and search. While the next
 * page or filter result loads, the previous result stays on screen
 * ("refreshing") so the layout doesn't jump.
 */
export function useAdvisingStudents(
  filters: AdvisingFilterValues,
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
  const {
    advisor,
    major,
    advisingReason,
    scheduleStatus,
    pendingRequestType,
    search,
  } = filters;
  const key = JSON.stringify([
    advisor,
    major,
    advisingReason,
    scheduleStatus,
    pendingRequestType,
    search,
    page,
    pageSize,
    attempt,
  ]);

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchAdvisingStudents(token, {
      filters: {
        advisor,
        major,
        advisingReason,
        scheduleStatus,
        pendingRequestType,
        search,
      },
      page,
      pageSize,
    })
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
  }, [
    token,
    advisor,
    major,
    advisingReason,
    scheduleStatus,
    pendingRequestType,
    search,
    page,
    pageSize,
    key,
  ]);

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
