import * as React from "react";

import { ASSISTANT_DATA_CHANGED_EVENT } from "@/features/assistant";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

export type ResourceState<T> =
  | { status: "loading" }
  | { status: "error"; message: string; code?: string }
  | { status: "ready"; data: T };

/**
 * Loads one resource with the signed-in token. `load` must be a stable
 * (module-level) function; `arg` is passed through and re-triggers the load.
 */
export function useApiResource<T, A = undefined, B = undefined>(
  load: (token: string, arg: A, arg2: B) => Promise<T>,
  arg?: A,
  arg2?: B,
) {
  const { token } = useAuth();
  const [state, setState] = React.useState<ResourceState<T>>({
    status: "loading",
  });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!token) return;
    let isCurrent = true;
    load(token, arg as A, arg2 as B)
      .then((data) => {
        if (isCurrent) setState({ status: "ready", data });
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setState({
          status: "error",
          message:
            error instanceof Error ? error.message : "Something went wrong.",
          code: error instanceof ApiError ? error.code : undefined,
        });
      });
    return () => {
      isCurrent = false;
    };
  }, [token, load, arg, arg2, attempt]);

  React.useEffect(() => {
    const handleAssistantChange = () => setAttempt((n) => n + 1);
    window.addEventListener(ASSISTANT_DATA_CHANGED_EVENT, handleAssistantChange);
    return () => {
      window.removeEventListener(
        ASSISTANT_DATA_CHANGED_EVENT,
        handleAssistantChange,
      );
    };
  }, []);

  const reload = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  // Live updates retain the current view while replacing it with fresh data.
  const refresh = () => setAttempt((n) => n + 1);
  const update = (transform: (data: T) => T) => setState((current) =>
    current.status === "ready" ? { status: "ready", data: transform(current.data) } : current);
  return { state, reload, refresh, update };
}
