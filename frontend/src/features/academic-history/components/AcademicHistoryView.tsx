import { RotateCw } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { IconLoader } from "@/components/IconLoader";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";

import type { HistoryTarget } from "../api";
import { useAcademicHistory } from "../hooks/useAcademicHistory";
import type { AcademicHistory } from "../types";
import { AcademicRecordSidebar } from "./AcademicRecordSidebar";
import { AcademicSummaryCard } from "./AcademicSummaryCard";
import { CompletedCoursesList } from "./CompletedCoursesList";
import { CourseViewSwitcher } from "./CourseViewSwitcher";
import { CurrentCoursesList } from "./CurrentCoursesList";
import { RemainingCoursesList } from "./RemainingCoursesList";

type CourseViewId = "completed" | "current" | "remaining";

/** The Courses card: one list at a time, switched by the buttons above it. */
function CoursesCard({ history }: { history: AcademicHistory }) {
  const [view, setView] = React.useState<CourseViewId>("completed");
  const idPrefix = React.useId();

  const views = [
    { id: "completed", label: "Completed" },
    { id: "current", label: "Current" },
    { id: "remaining", label: "Remaining" },
  ] as const;

  return (
    <SectionCard
      title="Courses"
      aside={
        <CourseViewSwitcher
          views={views}
          selected={view}
          onSelect={setView}
          idPrefix={idPrefix}
          label="Show"
        />
      }
    >
      <div
        id={`${idPrefix}-panel`}
        role="tabpanel"
        aria-labelledby={`${idPrefix}-tab-${view}`}
      >
        {view === "completed" && (
          <CompletedCoursesList courses={history.completedCourses} />
        )}
        {view === "current" && (
          <CurrentCoursesList courses={history.currentCourses} />
        )}
        {view === "remaining" && (
          <RemainingCoursesList courses={history.remainingCourses} />
        )}
      </div>
    </SectionCard>
  );
}

interface AcademicHistoryViewProps {
  target: HistoryTarget;
}

/** #54: a student's summary, then their completed, current or remaining courses. */
export function AcademicHistoryView({ target }: AcademicHistoryViewProps) {
  const { history, error, isLoading, reload } = useAcademicHistory(target);

  if (isLoading) {
    return <IconLoader label="Loading academic history" />;
  }

  if (error || !history) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <Alert>{error}</Alert>
        <Button variant="outline" size="lg" onClick={reload}>
          <RotateCw />
          Try again
        </Button>
      </div>
    );
  }

  // Staff see the student's summary on the Details tab, so their view uses the
  // same two-column layout as Details instead of repeating the summary card.
  if (target.kind === "student") {
    return (
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_36rem] flex-col gap-6">
          <CoursesCard history={history} />
        </div>
        <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-6">
          <AcademicRecordSidebar history={history} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AcademicSummaryCard student={history.student} />
      <CoursesCard history={history} />
    </div>
  );
}
