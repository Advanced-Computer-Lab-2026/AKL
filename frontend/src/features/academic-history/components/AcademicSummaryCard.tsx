import type * as React from "react";

import { SectionCard } from "@/components/SectionCard";

import { formatGpa, formatMajor } from "../labels";
import type { AcademicHistoryStudent } from "../types";

interface SummaryFieldProps {
  label: string;
  children: React.ReactNode;
}

function SummaryField({ label, children }: SummaryFieldProps) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-muted px-4 py-3">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-base break-words">{children}</dd>
    </div>
  );
}

interface AcademicSummaryCardProps {
  student: AcademicHistoryStudent;
}

export function AcademicSummaryCard({ student }: AcademicSummaryCardProps) {
  const { advisor } = student;

  return (
    <SectionCard
      title={student.fullName}
      aside={
        <span className="rounded-full bg-pill px-3 py-1 text-xs font-semibold text-pill-foreground">
          {student.studentId}
        </span>
      }
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryField label="Advisor">
          {advisor ? (
            <>
              {advisor.fullName}
              <span className="block text-sm break-all text-muted-foreground">
                {advisor.email}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Not assigned yet</span>
          )}
        </SummaryField>
        <SummaryField label="Major">{formatMajor(student.major)}</SummaryField>
        <SummaryField label="GPA">
          {formatGpa(student.gpa)}
          <span className="block text-sm text-muted-foreground">
            GUC scale, 0.7 is best
          </span>
        </SummaryField>
        <SummaryField label="Completed hours">
          {student.completedCreditHours}
        </SummaryField>
        <SummaryField label="Current semester">
          {student.currentSemester}
        </SummaryField>
      </dl>
    </SectionCard>
  );
}
