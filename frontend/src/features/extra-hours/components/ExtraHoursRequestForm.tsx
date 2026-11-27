import { Info } from "lucide-react";

import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import { useExtraHoursRequest } from "../hooks/useExtraHoursRequest";
import { limitExplanation, nothingToRequest } from "../requestRules";
import type { HoursRequest, Options } from "../types";
import { ExtraHoursCourseList } from "./ExtraHoursCourseList";
import { ExtraHoursRequestSummary } from "./ExtraHoursRequestSummary";

interface ExtraHoursRequestFormProps {
  studentId: string;
  options: Options;
  /** Codes of courses the student failed or did not attend. */
  repeatedCodes: ReadonlySet<string>;
  onSubmitted: (request: HoursRequest) => void;
}

/**
 * #83: an advisor picks the draft course to charge the extra hours to; the
 * form shows the hours against the allowance and limit, and the cost, before
 * submitting.
 */
export function ExtraHoursRequestForm({
  studentId,
  options,
  repeatedCodes,
  onSubmitted,
}: ExtraHoursRequestFormProps) {
  const request = useExtraHoursRequest({
    studentId,
    options,
    repeatedCodes,
    onSubmitted,
  });
  const { allowance, graduatingWithinYear } = request.hours;

  // The Request extra hours button already says this in a toast; this is for
  // the page opened from a link.
  const nothing = nothingToRequest(options);
  if (nothing) return <Alert variant="info">{nothing}</Alert>;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      {/* Only the draft's own courses: nothingToRequest above means it is over the allowance. */}
      <SectionCard title="Courses" className="min-w-0">
        <ExtraHoursCourseList
          courses={request.courses}
          selectedId={request.selectedId}
          isDisabled={request.isSaving}
          overAllowance={request.overAllowance}
          isBachelorTerm={request.isBachelorTerm}
          onToggle={request.toggle}
        />
      </SectionCard>
      <SectionCard
        title={
          <span className="inline-flex items-center gap-2">
            Request
            <Popover>
              <PopoverTrigger
                openOnHover
                aria-label="About submitting this request"
                className="rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Info aria-hidden="true" className="size-4" />
              </PopoverTrigger>
              <PopoverContent align="start" className="font-normal">
                <span className="flex flex-col gap-1 font-sans text-sm font-normal">
                  {/* Why it can't be submitted yet, when it can't. */}
                  {request.problem && <span>{request.problem}</span>}
                  <span className="text-muted-foreground">
                    {limitExplanation(allowance, graduatingWithinYear)}
                  </span>
                  <span className="text-muted-foreground">
                    The coordinator reviews it. The cost is confirmed when you
                    submit.
                  </span>
                </span>
              </PopoverContent>
            </Popover>
          </span>
        }
        className="lg:sticky lg:top-4"
      >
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
