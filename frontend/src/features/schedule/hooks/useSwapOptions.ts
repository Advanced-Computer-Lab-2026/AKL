import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { useScheduleUpdates } from "@/lib/scheduleUpdates";

import { fetchSwapOptions } from "../api";
import type { SwapOptions } from "../types";

export type SwapOptionsState =
  | { status: "loading" }
  /** The student has no schedule this term, so there is nothing to swap. */
  | { status: "no-schedule" }
  /** No academic term is in progress. */
  | { status: "no-term" }
  | { status: "error"; message: string }
  | { status: "ready"; data: SwapOptions };

const FALLBACK_MESSAGE =
  "Couldn't load the groups you can switch to. Try again.";

/** Loads the signed-in normal student's swap options (Req 34). */
export function useSwapOptions() {
  const { token } = useAuth();
  const [attempt, setAttempt] = React.useState(0);
  useScheduleUpdates(() => setAttempt((current) => current + 1));
  const [result, setResult] = React.useState<{
    attempt: number;
    state: Exclude<SwapOptionsState, { status: "loading" }>;
  } | null>(null);

  React.useEffect(() => {
    if (!token) return undefined;

    let isCurrent = true;
    fetchSwapOptions(token)
      .then((data) => {
        if (isCurrent) setResult({ attempt, state: { status: "ready", data } });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        const code = error instanceof ApiError ? error.code : undefined;
        setResult({
          attempt,
          state:
            code === "SCHEDULE_NOT_FOUND"
              ? { status: "no-schedule" }
              : code === "NO_ACTIVE_TERM"
                ? { status: "no-term" }
                : {
                    status: "error",
                    message:
                      error instanceof ApiError
                        ? error.message
                        : FALLBACK_MESSAGE,
                  },
        });
      });

    return () => {
      isCurrent = false;
    };
  }, [token, attempt]);

  // A retry shows "loading" until its own answer arrives.
  const state: SwapOptionsState =
    result && result.attempt === attempt ? result.state : { status: "loading" };

  return { state, retry: () => setAttempt((current) => current + 1) };
}
