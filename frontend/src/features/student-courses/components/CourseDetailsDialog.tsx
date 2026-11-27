import { CalendarOff } from "lucide-react";
import type * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";

import type { CourseDetails, RegisteredCourse } from "../api";
import { useCourseDetails } from "../hooks/useCourseDetails";
import { formatCreditHours } from "../labels";
import { SlotSection } from "./SlotSection";

interface CourseDetailsDialogProps {
  /** The course being shown; kept while closing so the exit animation has content. */
  course: RegisteredCourse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusTo: React.RefObject<HTMLElement | null>;
}

const SECTIONS = [
  { key: "lectures", label: "Lecture" },
  { key: "tutorials", label: "Tutorial" },
  { key: "labs", label: "Lab" },
] as const;

function AssignedSlots({ data }: { data: CourseDetails }) {
  const sections = SECTIONS.filter(({ key }) => data[key].length > 0);

  if (sections.length === 0) {
    return (
      <ListEmptyState
        size="compact"
        icon={CalendarOff}
        message="No lecture, tutorial or lab is assigned for this course."
        className="m-0"
      />
    );
  }

  return (
    <div>
      {sections.map(({ key, label }) => (
        <SlotSection key={key} label={label} slots={data[key]} />
      ))}
    </div>
  );
}

/** Popup with the lecture, tutorial and lab assigned to the student for one course. */
export function CourseDetailsDialog({
  course,
  open,
  onOpenChange,
  returnFocusTo,
}: CourseDetailsDialogProps) {
  const { state, retry } = useCourseDetails(course?.courseId ?? null);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      overline={course?.courseCode}
      title={course?.name ?? ""}
      subtitle={course ? formatCreditHours(course.creditHours) : undefined}
      returnFocusTo={returnFocusTo}
    >
      {/* Fixed minimum height so the card doesn't jump while loading. */}
      <div
        className="min-h-40"
        aria-live="polite"
        aria-busy={state.status === "loading"}
      >
        {state.status === "loading" && (
          <div className="grid min-h-40 place-items-center">
            <IconLoader label="Loading lecture, tutorial and lab" />
          </div>
        )}

        {state.status === "error" && (
          <div className="flex flex-col items-start gap-3">
            <Alert>{state.message}</Alert>
            <Button variant="outline" size="lg" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {state.status === "ready" && <AssignedSlots data={state.data} />}
      </div>
    </Dialog>
  );
}
