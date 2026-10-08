import * as React from "react";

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
export function useApiResource<T, A = undefined>(
  load: (token: string, arg: A) => Promise<T>,
  arg?: A,
) {
  const { token } = useAuth();
  const [state, setState] = React.useState<ResourceState<T>>({
    status: "loading",
  });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!token) return;
    let isCurrent = true;
    load(token, arg as A)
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
  }, [token, load, arg, attempt]);

  const reload = () => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  return { state, reload };
}
