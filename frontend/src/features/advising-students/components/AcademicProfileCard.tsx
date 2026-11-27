import { RecordField } from "@/components/RecordField";
import { SectionCard } from "@/components/SectionCard";

import type { AdvisingStudentDetails } from "../api";
import { formatMajor } from "../labels";

const ROW =
  "grid gap-x-6 gap-y-5 border-b border-border py-5 first:pt-0 last:border-0 last:pb-0 sm:grid-cols-3";

interface AcademicProfileCardProps {
  student: AdvisingStudentDetails;
}

/** The student's programme and results so far, in rows of related fields. */
export function AcademicProfileCard({ student }: AcademicProfileCardProps) {
  return (
    <SectionCard title="Academic profile">
      <div>
        <dl className={ROW}>
          <RecordField label="Full name">{student.fullName}</RecordField>
          <RecordField label="GUC email">{student.email}</RecordField>
          <RecordField label="Student ID">
            {student.studentId ? (
              <span className="tabular-nums">{student.studentId}</span>
            ) : (
              "Not available"
            )}
          </RecordField>
        </dl>
        <dl className={ROW}>
          <RecordField label="Major">
            {student.major ? formatMajor(student.major) : "Not declared"}
          </RecordField>
          <RecordField label="Current semester">
            {student.currentSemester !== null
              ? `Semester ${student.currentSemester}`
              : "Not available"}
          </RecordField>
          <RecordField label="GPA">
            <span className="tabular-nums">
              {student.gpa !== null ? student.gpa.toFixed(2) : "Not available"}
            </span>
          </RecordField>
        </dl>
        <dl className={ROW}>
          <RecordField label="Completed credit hours">
            <span className="tabular-nums">{student.completedCreditHours}</span>
          </RecordField>
        </dl>
      </div>
    </SectionCard>
  );
}
