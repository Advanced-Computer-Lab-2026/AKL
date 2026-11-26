import { SectionCard } from "@/components/SectionCard";

import type { DirectoryStudent } from "../api";
import { formatDirectoryLabel, formatDirectoryMajor } from "../labels";
import { ProfileField } from "./ProfileField";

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
          <ProfileField label="Full name">{student.fullName}</ProfileField>
          <ProfileField label="GUC email">{student.email}</ProfileField>
          <ProfileField label="Student ID">
            <span className="tabular-nums">{profile.studentId}</span>
          </ProfileField>
        </dl>
        <dl className={ROW}>
          <ProfileField label="Student type">
            {formatDirectoryLabel(profile.studentType)}
          </ProfileField>
          <ProfileField label="Faculty">
            {formatDirectoryLabel(profile.faculty)}
          </ProfileField>
          <ProfileField label="Major">
            {formatDirectoryMajor(profile.major)}
          </ProfileField>
        </dl>
        <dl className={ROW}>
          <ProfileField label="Current semester">
            Semester {profile.currentSemester}
          </ProfileField>
          <ProfileField label="Study group">{profile.studyGroup}</ProfileField>
          <ProfileField label="GPA">
            <span className="tabular-nums">
              {profile.gpa?.toFixed(2) ?? "Not available"}
            </span>
          </ProfileField>
        </dl>
        <dl className={ROW}>
          <ProfileField label="Academic standing">
            <span
              className={
                profile.academicStanding === "PROBATION"
                  ? "text-destructive"
                  : undefined
              }
            >
              {formatDirectoryLabel(profile.academicStanding)}
            </span>
          </ProfileField>
          <ProfileField label="Advising reason">
            {profile.advisingReason
              ? formatDirectoryLabel(profile.advisingReason)
              : "Not applicable"}
          </ProfileField>
        </dl>
      </div>
    </SectionCard>
  );
}
