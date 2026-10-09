import { ApiError, apiRequest } from "@/lib/api";

/** POST /api/courses/import result (backend courseImport.service.js). */
export interface ImportPlan {
  /** true when the server only checked the file and saved nothing */
  dryRun: boolean;
  totalRows: number;
  created: number;
  updated: number;
  courses: {
    /** Line number in the file */
    row: number;
    courseId: string;
    courseCode: string;
    majors: string[];
    recommendedSemester: number;
    action: "CREATED" | "UPDATED";
  }[];
}

export interface ColumnError {
  column: string;
  message: string;
}

export interface RowError {
  /** Line number in the file */
  row: number;
  column: string;
  value: string;
  message: string;
}

/** `error.details` of a CSV_VALIDATION_FAILED response. */
export interface ImportErrors {
  columnErrors: ColumnError[];
  rowErrors: RowError[];
}

/**
 * Sends the CSV text as-is (Content-Type: text/csv). With `dryRun` the server
 * validates the whole file and returns the plan without saving anything;
 * without it, every row is saved or none is.
 */
export function importCourses(
  token: string | null,
  csv: string,
  { dryRun }: { dryRun: boolean },
) {
  return apiRequest<ImportPlan>(
    `/courses/import${dryRun ? "?dryRun=true" : ""}`,
    { method: "POST", body: csv, contentType: "text/csv", token },
  );
}

/** The column and row errors of a failed import, if the error carries them. */
export function readImportErrors(error: unknown): ImportErrors | null {
  if (!(error instanceof ApiError) || error.code !== "CSV_VALIDATION_FAILED") {
    return null;
  }
  const details = error.details as Partial<ImportErrors> | undefined;
  return {
    columnErrors: details?.columnErrors ?? [],
    rowErrors: details?.rowErrors ?? [],
  };
}
