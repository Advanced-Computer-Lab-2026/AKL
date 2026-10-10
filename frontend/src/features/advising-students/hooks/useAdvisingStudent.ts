import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { fetchAdvisingStudent, type AdvisingStudentDetails } from "../api";

const FALLBACK_MESSAGE = "Couldn't load this student's details. Try again.";

/** Loads one advising student's details for any advisor. */
export function useAdvisingStudent(studentId: string) {
  const { token } = useAuth();
  const [attempt, setAttempt] = React.useState(0);
  const [loaded, setLoaded] = React.useState<{
    key: string;
    student: AdvisingStudentDetails;
  } | null>(null);
  const [failure, setFailure] = React.useState<{
    key: string;
    message: string;
  } | null>(null);
  const key = `${studentId}:${attempt}`;

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchAdvisingStudent(token, studentId)
      .then((student) => {
        if (!isCancelled) setLoaded({ key, student });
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
  }, [token, studentId, key]);

  const status: "loading" | "ready" | "error" =
    failure?.key === key ? "error" : loaded?.key === key ? "ready" : "loading";

  return {
    status,
    student: loaded?.key === key ? loaded.student : null,
    errorMessage: failure?.key === key ? failure.message : null,
    retry: () => setAttempt((current) => current + 1),
  };
}

/** What the hook returns, for pages that receive it from a parent route. */
export type AdvisingStudentResource = ReturnType<typeof useAdvisingStudent>;
