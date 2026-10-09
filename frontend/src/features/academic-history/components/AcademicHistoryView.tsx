import { RotateCw } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";

import type { HistoryTarget } from "../api";
import { useAcademicHistory } from "../hooks/useAcademicHistory";
import type { AcademicHistory } from "../types";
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
    {
      id: "completed",
      label: "Completed",
      count: history.completedCourses.length,
    },
    { id: "current", label: "Current", count: history.currentCourses.length },
    {
      id: "remaining",
      label: "Remaining",
      count: history.remainingCourses.length,
    },
  ] as const;

  return (
    <section
      aria-labelledby={`${idPrefix}-heading`}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 text-card-foreground sm:p-6"
    >
      <h2 id={`${idPrefix}-heading`} className="sr-only">
        Courses
      </h2>
      <CourseViewSwitcher
        views={views}
        selected={view}
        onSelect={setView}
        idPrefix={idPrefix}
      />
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
    </section>
  );
}

interface AcademicHistoryViewProps {
  target: HistoryTarget;
}

/** #54: a student's summary, then their completed, current or remaining courses. */
export function AcademicHistoryView({ target }: AcademicHistoryViewProps) {
  const { history, error, isLoading, reload } = useAcademicHistory(target);

  if (isLoading) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner />
        Loading academic history…
      </p>
    );
  }

  if (error || !history) {
    return (
      <div role="alert" className="flex max-w-xl flex-col items-start gap-3">
        <Alert>{error}</Alert>
        <Button variant="outline" size="lg" onClick={reload}>
          <RotateCw />
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <AcademicSummaryCard student={history.student} />
      <CoursesCard history={history} />
    </div>
  );
}
