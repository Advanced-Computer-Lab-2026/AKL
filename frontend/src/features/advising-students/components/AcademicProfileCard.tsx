import { SectionCard } from "@/components/SectionCard";

import type { AdvisingStudentDetails } from "../api";
import { formatMajor } from "../labels";
import { AdvisingDetailField } from "./AdvisingDetailField";

interface AcademicProfileCardProps {
  student: AdvisingStudentDetails;
}

/** The student's programme and results so far. */
export function AcademicProfileCard({ student }: AcademicProfileCardProps) {
  return (
    <SectionCard title="Academic Profile">
      <dl className="grid sm:grid-cols-2 sm:gap-x-8">
        <AdvisingDetailField label="Major">
          {student.major ? (
            formatMajor(student.major)
          ) : (
            <span className="text-muted-foreground">Not declared</span>
          )}
        </AdvisingDetailField>
        <AdvisingDetailField label="Current semester">
          {student.currentSemester ?? (
            <span className="text-muted-foreground">Not available</span>
          )}
        </AdvisingDetailField>
        <AdvisingDetailField label="GPA">
          {student.gpa !== null ? (
            <span className="tabular-nums">{student.gpa.toFixed(2)}</span>
          ) : (
            <span className="text-muted-foreground">Not available</span>
          )}
        </AdvisingDetailField>
        <AdvisingDetailField label="Completed credit hours">
          <span className="tabular-nums">{student.completedCreditHours}</span>
        </AdvisingDetailField>
      </dl>
    </SectionCard>
  );
}
