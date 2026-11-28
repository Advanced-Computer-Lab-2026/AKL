import { apiDownload, apiRequest, apiRequestPage } from "@/lib/api";

import type {
  AcademicHistory,
  EligibleCourse,
  MandatoryCourses,
  RemovalReason,
  RemovalRequest,
  RemovalRequestRow,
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

/**
 * Every attended year's transcript, oldest first, so the terms can be listed
 * one by one. `yearsPath` is transcriptYearsPath(target); a student has only a
 * few years, so loading them all at once is cheap.
 */
export async function fetchAllTranscripts(token: string, yearsPath: string) {
  const { academicYears } = await fetchTranscriptYears(token, yearsPath);
  return Promise.all(
    academicYears.map((year) =>
      fetchTranscript(token, `${yearsPath}/${encodeURIComponent(year)}`),
    ),
  );
}

/**
 * The transcript page's data. The GPA is the recorded one from the academic
 * history. `basePath` is studentBasePath(target).
 */
export async function fetchTranscriptPage(token: string, basePath: string) {
  const [transcripts, history] = await Promise.all([
    fetchAllTranscripts(token, `${basePath}/transcripts`),
    apiRequest<AcademicHistory>(`${basePath}/academic-history`, { token }),
  ]);
  const { gpa, completedCreditHours } = history.student;
  return { transcripts, gpa, completedCreditHours };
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

/** GET /students/:studentId/eligible-courses: the non-mandatory courses open to the student this term. */
export function fetchEligibleCourses(token: string, studentId: string) {
  return apiRequest<{ courses: EligibleCourse[] }>(
    `/students/${encodeURIComponent(studentId)}/eligible-courses`,
    { token },
  );
}

/** POST …/mandatory-courses/:courseId/removal-requests (advisor) */
export function requestMandatoryRemoval(
  token: string,
  studentId: string,
  courseId: string,
  body: { reason: RemovalReason; note?: string },
) {
  return apiRequest<RemovalRequest>(
    `${mandatoryCoursesPath(studentId)}/${encodeURIComponent(courseId)}/removal-requests`,
    { method: "POST", body, token },
  );
}

/** PATCH …/mandatory-courses/removal-requests/:requestId (coordinator) */
export function decideMandatoryRemoval(
  token: string,
  studentId: string,
  requestId: string,
  decision: "APPROVED" | "REJECTED",
  responseNote?: string,
) {
  return apiRequest<RemovalRequest>(
    `${mandatoryCoursesPath(studentId)}/removal-requests/${encodeURIComponent(requestId)}`,
    { method: "PATCH", body: { decision, responseNote }, token },
  );
}

/** GET /students/mandatory-removal-requests (coordinator): the current term's requests. */
export function fetchRemovalRequests(token: string, query: string) {
  return apiRequestPage<RemovalRequestRow>(
    `/students/mandatory-removal-requests${query}`,
    { token },
  );
}
