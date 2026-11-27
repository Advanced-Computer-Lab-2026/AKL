import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { useScheduleUpdates } from "@/lib/scheduleUpdates";

import { fetchMySchedule } from "../api";
import type { ScheduleView } from "../types";

export type MyScheduleState =
  | { status: "loading" }
  | { status: "empty" }
  | { status: "error"; message: string }
  | { status: "ready"; schedule: ScheduleView };

/**
 * Loads the signed-in student's schedule. A 404 means none is assigned yet.
 * `reload` tries again after an error.
 */
export function useMySchedule() {
  const { token } = useAuth();
  const [state, setState] = React.useState<MyScheduleState>({
    status: "loading",
  });
  const [attempt, setAttempt] = React.useState(0);
  useScheduleUpdates(() => setAttempt((current) => current + 1));

  React.useEffect(() => {
    if (!token) return;
    let isCurrent = true;
    fetchMySchedule(token)
      .then((schedule) => {
        if (isCurrent) setState({ status: "ready", schedule });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        if (error instanceof ApiError && error.code === "SCHEDULE_NOT_FOUND") {
          setState({ status: "empty" });
        } else {
          setState({
            status: "error",
            message:
              error instanceof Error ? error.message : "Something went wrong.",
          });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [token, attempt]);

  const reload = () => {
    setState({ status: "loading" });
    setAttempt((current) => current + 1);
  };

  return { state, reload };
}
