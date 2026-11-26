import { RecordField } from "@/components/RecordField";
import { SectionCard } from "@/components/SectionCard";

import type { DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";

const ROW =
  "grid gap-x-6 gap-y-5 border-b border-border py-5 first:pt-0 last:border-0 last:pb-0 sm:grid-cols-3";

interface AcademicProfileSectionProps {
  student: DirectoryStudent;
}

/** Who the student is and where they stand, in rows of related fields. */
export function AcademicProfileSection({
  student,
}: AcademicProfileSectionProps) {
  const profile = student.studentProfile;

  return (
    <SectionCard title="Academic profile">
      <div>
        <dl className={ROW}>
          <RecordField label="Full name">{student.fullName}</RecordField>
          <RecordField label="GUC email">{student.email}</RecordField>
          <RecordField label="Student ID">
            <span className="tabular-nums">{profile.studentId}</span>
          </RecordField>
        </dl>
        <dl className={ROW}>
          <RecordField label="Student type">
            {formatDirectoryLabel(profile.studentType)}
          </RecordField>
          <RecordField label="Faculty">
            {formatDirectoryLabel(profile.faculty)}
          </RecordField>
          <RecordField label="Major">
            {formatDirectoryMajor(profile.major)}
          </RecordField>
        </dl>
        <dl className={ROW}>
          <RecordField label="Current semester">
            Semester {profile.currentSemester}
          </RecordField>
          <RecordField label="Study group">{profile.studyGroup}</RecordField>
          <RecordField label="GPA">
            <span className="tabular-nums">
              {profile.gpa?.toFixed(2) ?? "Not available"}
            </span>
          </RecordField>
        </dl>
        <dl className={ROW}>
          <RecordField label="Academic standing">
            <span
              className={
                profile.academicStanding === "PROBATION"
                  ? "text-destructive"
                  : undefined
              }
            >
              {formatDirectoryLabel(profile.academicStanding)}
            </span>
          </RecordField>
          <RecordField label="Advising reason">
            {profile.advisingReason
              ? formatDirectoryLabel(profile.advisingReason)
              : "Not applicable"}
          </RecordField>
        </dl>
      </div>
    </SectionCard>
  );
}
