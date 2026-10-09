import { apiDownload, apiRequest } from "@/lib/api";

import type {
  AcademicHistory,
  MandatoryCourses,
  Transcript,
  TranscriptYears,
} from "./types";

/** Whose records to load: the logged-in student, or a student picked by staff. */
export type HistoryTarget =
  { kind: "self" } | { kind: "student"; studentId: string };

/** "/students/me" for the student themself, "/students/:id" for staff. */
export function studentBasePath(target: HistoryTarget) {
  return target.kind === "self"
    ? "/students/me"
    : `/students/${encodeURIComponent(target.studentId)}`;
}

/** GET …/academic-history (#54) */
export function fetchAcademicHistory(
  target: HistoryTarget,
  token: string | null,
) {
  return apiRequest<AcademicHistory>(
    `${studentBasePath(target)}/academic-history`,
    { token },
  );
}

/*
 * Transcripts (#55, #56). The loaders take a path string so useApiResource
 * gets a stable argument; build it with transcriptYearsPath/transcriptPath.
 */

export function transcriptYearsPath(target: HistoryTarget) {
  return `${studentBasePath(target)}/transcripts`;
}

export function transcriptPath(target: HistoryTarget, academicYear: string) {
  return `${transcriptYearsPath(target)}/${encodeURIComponent(academicYear)}`;
}

/** GET …/transcripts: the academic years the student attended. */
export function fetchTranscriptYears(token: string, path: string) {
  return apiRequest<TranscriptYears>(path, { token });
}

/** GET …/transcripts/:academicYear */
export function fetchTranscript(token: string, path: string) {
  return apiRequest<Transcript>(path, { token });
}

/** GET …/transcripts/:academicYear/pdf: the PDF the backend generates. */
export function downloadTranscriptPdf(
  target: HistoryTarget,
  academicYear: string,
  token: string | null,
) {
  return apiDownload(`${transcriptPath(target, academicYear)}/pdf`, { token });
}

/* Mandatory-course candidates (#61), staff only. */

export function mandatoryCoursesPath(studentId: string) {
  return `/students/${encodeURIComponent(studentId)}/mandatory-courses`;
}

/** GET /students/:studentId/mandatory-courses */
export function fetchMandatoryCourses(token: string, path: string) {
  return apiRequest<MandatoryCourses>(path, { token });
}
