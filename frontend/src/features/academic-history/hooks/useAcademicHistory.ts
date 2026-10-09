import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { fetchAcademicHistory, type HistoryTarget } from "../api";
import type { AcademicHistory } from "../types";

const UNEXPECTED_ERROR = "Something went wrong. Please try again.";

interface Result {
  requestKey: string;
  history?: AcademicHistory;
  error?: string;
}

/** Loads a student's academic history; refetches when the target changes. */
export function useAcademicHistory(target: HistoryTarget) {
  const { token } = useAuth();
  const [reloadCount, setReloadCount] = React.useState(0);
  const [result, setResult] = React.useState<Result | null>(null);

  const studentId = target.kind === "student" ? target.studentId : null;
  const requestKey = `${studentId ?? "me"}#${reloadCount}`;

  React.useEffect(() => {
    let isCancelled = false;
    const request: HistoryTarget = studentId
      ? { kind: "student", studentId }
      : { kind: "self" };

    fetchAcademicHistory(request, token).then(
      (history) => {
        if (!isCancelled) setResult({ requestKey, history });
      },
      (error: unknown) => {
        if (isCancelled) return;
        const message =
          error instanceof ApiError ? error.message : UNEXPECTED_ERROR;
        setResult({ requestKey, error: message });
      },
    );

    return () => {
      isCancelled = true;
    };
  }, [studentId, token, requestKey]);

  // A result for an earlier request means the current one is still loading.
  const current = result?.requestKey === requestKey ? result : null;

  return {
    history: current?.history,
    error: current?.error ?? null,
    isLoading: current === null,
    reload: () => setReloadCount((count) => count + 1),
  };
}
