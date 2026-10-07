import type { StudentProfile } from "@/lib/auth-types";

export const STUDENT_TYPE_LABEL: Record<StudentProfile["studentType"], string> =
  {
    NORMAL: "Normal",
    ADVISING: "Advising",
  };

export const STANDING_LABEL: Record<
  StudentProfile["academicStanding"],
  string
> = {
  PROBATION: "Probation",
  GOOD_ACADEMIC_STANDING: "Good Academic Standing",
};

const ADVISING_REASON_LABEL: Record<string, string> = {
  PROBATION: "Academic probation",
  FAILED_COURSES: "Failed courses",
  UNATTENDED_COURSES: "Unattended courses",
  UNDECLARED_MAJOR: "Undeclared major",
  TRANSFER: "Transfer student",
};

const MAJOR_LABEL: Record<string, string> = {
  CS: "Computer Science (CS)",
  DMET: "Digital Media Engineering and Technology (DMET)",
};

/** "SCHEDULE_ASSIGNED" -> "Schedule assigned" */
function humanize(value: string) {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatAdvisingReason(reason: string | undefined) {
  if (!reason) return "Not specified";
  return ADVISING_REASON_LABEL[reason] ?? humanize(reason);
}

export function formatMajor(major: string) {
  return MAJOR_LABEL[major] ?? major;
}

export function formatScheduleStatus(status: string) {
  // Derived by the server for a normal student who hasn't been assigned a schedule yet.
  if (status === "NOT_ASSIGNED") return "Not assigned yet";
  return humanize(status);
}

export function formatGpa(gpa: number | null) {
  return gpa === null ? "Not available" : gpa.toFixed(2);
}
