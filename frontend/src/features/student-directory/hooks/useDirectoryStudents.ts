import * as React from "react";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import {
  fetchAdvisorOptions,
  fetchDirectoryStudents,
  type AdvisorOption,
  type DirectoryStudent,
} from "../api";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      students: DirectoryStudent[];
      advisors: AdvisorOption[];
    };

const FALLBACK_MESSAGE =
  "Couldn't load the student directory. Please try again.";

/** Loads every student and every advisor (for the advisor filter). */
export function useDirectoryStudents() {
  const { token } = useAuth();
  const [state, setState] = React.useState<State>({ status: "loading" });
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    if (!token) return undefined;

    let isCancelled = false;
    Promise.all([
      fetchDirectoryStudents(token),
      // If only this fails, the filter still offers the advisors seen in the list.
      fetchAdvisorOptions(token).catch((): AdvisorOption[] => []),
    ])
      .then(([students, advisors]) => {
        if (!isCancelled) setState({ status: "ready", students, advisors });
      })
      .catch((error: unknown) => {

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

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((current) => current + 1);
  };

  return { state, retry };
}
