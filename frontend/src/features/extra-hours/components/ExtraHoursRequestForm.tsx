import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";

import { useExtraHoursRequest } from "../hooks/useExtraHoursRequest";
import type { HoursRequest, Options } from "../types";
import { ExtraHoursCourseList } from "./ExtraHoursCourseList";
import { ExtraHoursRequestSummary } from "./ExtraHoursRequestSummary";

interface ExtraHoursRequestFormProps {
  studentId: string;
  options: Options;
  /** Offerings the student may take; null lists every offering. */
  eligibleOfferings: ReadonlySet<string> | null;
  /** Codes of courses the student failed or did not attend. */
  repeatedCodes: ReadonlySet<string>;
  onSubmitted: (request: HoursRequest) => void;
}

/**
 * #83: an advisor picks the courses that need extra hours; the form shows the
 * hours against the allowance and limit, and the cost, before submitting.
 */
export function ExtraHoursRequestForm({
  studentId,
  options,
  eligibleOfferings,
  repeatedCodes,
  onSubmitted,
}: ExtraHoursRequestFormProps) {
  const request = useExtraHoursRequest({
    studentId,
    options,
    eligibleOfferings,
    repeatedCodes,
    onSubmitted,
  });

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <SectionCard
        title="Courses"
        aside={
          <span className="text-sm text-muted-foreground">
            {request.chosen.length} selected
          </span>
        }
      >
        <ExtraHoursCourseList
          courses={request.courses}
          selected={request.selected}
          isDisabled={request.isSaving}
          onToggle={request.toggle}
        />
      </SectionCard>
      <SectionCard title="Request" className="lg:sticky lg:top-4">
        <ExtraHoursRequestSummary
          hours={request.hours}
          chosen={request.chosen}
          amountCents={request.amountCents}
          note={request.note}
          onNoteChange={request.setNote}
          problem={request.problem}
          isSaving={request.isSaving}
          onSubmit={request.send}
        />
      </SectionCard>
      {request.error && <Alert>{request.error}</Alert>}
    </div>
  );
}
