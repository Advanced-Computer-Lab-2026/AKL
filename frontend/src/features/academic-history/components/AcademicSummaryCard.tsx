import { RecordField } from "@/components/RecordField";
import { SectionCard } from "@/components/SectionCard";

import { formatGpa } from "../labels";
import type { AcademicHistoryStudent } from "../types";

interface AcademicSummaryCardProps {
  student: AcademicHistoryStudent;
}

export function AcademicSummaryCard({ student }: AcademicSummaryCardProps) {
  const { advisor } = student;

  return (
    <SectionCard>
      <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:flex lg:justify-between">
        <RecordField label="Advisor">
          {advisor ? (
            <>
              {advisor.fullName}
              <span className="block text-sm font-normal break-all text-muted-foreground">
                {advisor.email}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Not assigned yet</span>
          )}
        </RecordField>
        <RecordField label="Major">{student.major}</RecordField>
        <RecordField label="Current semester">
          Semester {student.currentSemester}
        </RecordField>
        <RecordField label="GPA">
          <span className="tabular-nums">{formatGpa(student.gpa)}</span>
        </RecordField>
        <RecordField label="Completed credit hours">
          <span className="tabular-nums">{student.completedCreditHours}</span>
        </RecordField>
      </dl>
    </SectionCard>
  );
}
