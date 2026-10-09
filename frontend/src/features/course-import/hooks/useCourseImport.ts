import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import {
  importCourses,
  readImportErrors,
  type ImportErrors,
  type ImportPlan,
} from "../api";
import { MAX_FILE_BYTES } from "../csvFormat";

const UNEXPECTED_ERROR = "Something went wrong. Please try again.";

export type ImportState =
  | { step: "choose" }
  | { step: "checking"; fileName: string }
  /** The file can't be imported; `errors` is null for file-level problems. */
  | {
      step: "invalid";
      fileName: string;
      message: string;
      errors: ImportErrors | null;
    }
  /** Checked and valid: shows what will happen. `error` is a failed import. */
  | {
      step: "ready";
      fileName: string;
      csv: string;
      plan: ImportPlan;
      isImporting: boolean;
      error: string | null;
    }
  | { step: "done"; fileName: string; result: ImportPlan };

function messageOf(error: unknown) {
  return error instanceof ApiError ? error.message : UNEXPECTED_ERROR;
}

/**
 * #128: check a CSV file with the server first (a dry run saves nothing),
 * then import it. The server checks again on import, so a catalogue that
 * changed in between can't slip through.
 */
export function useCourseImport() {
  const { token } = useAuth();
  const [state, setState] = React.useState<ImportState>({ step: "choose" });

  const chooseFile = async (file: File) => {
    const fileName = file.name;
    if (!/\.csv$/i.test(fileName)) {
      setState({
        step: "invalid",
        fileName,
        message: "Choose a .csv file.",
        errors: null,
      });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setState({
        step: "invalid",
        fileName,
        message: "The file is larger than 2 MB. Split it into smaller files.",
        errors: null,
      });
      return;
    }

    setState({ step: "checking", fileName });
    try {
      const csv = await file.text();
      const plan = await importCourses(token, csv, { dryRun: true });
      setState({
        step: "ready",
        fileName,
        csv,
        plan,
        isImporting: false,
        error: null,
      });
    } catch (error) {
      setState({
        step: "invalid",
        fileName,
        message: messageOf(error),
        errors: readImportErrors(error),
      });
    }
  };

  const confirmImport = async () => {
    if (state.step !== "ready") return;
    const { fileName, csv } = state;

    setState({ ...state, isImporting: true, error: null });
    try {
      const result = await importCourses(token, csv, { dryRun: false });
      setState({ step: "done", fileName, result });
    } catch (error) {
      const errors = readImportErrors(error);
      // The catalogue changed since the check and the file no longer passes.
      if (errors) {
        setState({
          step: "invalid",
          fileName,
          message: messageOf(error),
          errors,
        });
      } else {
        setState({ ...state, isImporting: false, error: messageOf(error) });
      }
    }
  };

  const reset = () => setState({ step: "choose" });

  return { state, chooseFile, confirmImport, reset };
}
