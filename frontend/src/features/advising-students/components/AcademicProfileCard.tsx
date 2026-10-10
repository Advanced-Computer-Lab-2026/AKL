import { DetailTile } from "@/components/DetailTile";
import { SectionCard } from "@/components/SectionCard";

import type { AdvisingStudentDetails } from "../api";
import { formatMajor } from "../labels";

interface AcademicProfileCardProps {
  student: AdvisingStudentDetails;
}

/** The student's programme and results so far. */
export function AcademicProfileCard({ student }: AcademicProfileCardProps) {
  return (
    <SectionCard title="Academic Profile">
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DetailTile label="Major">
          {student.major ? (
            formatMajor(student.major)
          ) : (
            <span className="text-muted-foreground">Not declared</span>
          )}
        </DetailTile>
        <DetailTile label="Current semester">
          {student.currentSemester ?? (
            <span className="text-muted-foreground">Not available</span>
          )}
        </DetailTile>
        <DetailTile label="GPA">
          {student.gpa !== null ? (
            <span className="tabular-nums">{student.gpa.toFixed(2)}</span>
          ) : (
            <span className="text-muted-foreground">Not available</span>
          )}
        </DetailTile>
        <DetailTile label="Completed credit hours">
          <span className="tabular-nums">{student.completedCreditHours}</span>
        </DetailTile>
      </dl>
    </SectionCard>
  );
}
