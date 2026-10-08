import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { fetchAdvisingStudents, type AdvisingStudentsList } from "../api";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: AdvisingStudentsList };

const FALLBACK_MESSAGE = "Couldn't load the advising students. Try again.";

/** Loads every advising student for the logged-in advisor, with a retry. */
export function useAdvisingStudents() {
  const { token } = useAuth();
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    fetchAdvisingStudents(token)
      .then((data) => {
        if (!isCancelled) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        const message =
          error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
        setState({ status: "error", message });
      });

    return () => {
      isCancelled = true;
    };
  }, [token, attempt]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((current) => current + 1);
  };

  return { state, retry };
}
