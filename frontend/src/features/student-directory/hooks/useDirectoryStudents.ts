import * as React from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { fetchDirectoryStudents, type DirectoryStudent } from "../api";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; students: DirectoryStudent[] };

const FALLBACK_MESSAGE =
  "Couldn't load the student directory. Please try again.";

export function useDirectoryStudents() {
  const { token } = useAuth();
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;

    async function load() {
      setState({ status: "loading" });
      try {
        const students = await fetchDirectoryStudents(token!);
        if (!isCancelled) setState({ status: "ready", students });
      } catch (error: unknown) {
        if (isCancelled) return;
        setState({
          status: "error",
          message: error instanceof ApiError ? error.message : FALLBACK_MESSAGE,
        });
      }
    }

    load();

    return () => {
      isCancelled = true;
    };
  }, [token, attempt]);

  const retry = () => setAttempt((current) => current + 1);

  return { state, retry };
}
