import { RotateCw } from "lucide-react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";

import type { HistoryTarget } from "../api";
import { useAcademicHistory } from "../hooks/useAcademicHistory";
import { AcademicSummaryCard } from "./AcademicSummaryCard";
import { CompletedCoursesSection } from "./CompletedCoursesSection";
import { CurrentCoursesSection } from "./CurrentCoursesSection";
import { RemainingCoursesSection } from "./RemainingCoursesSection";

interface AcademicHistoryViewProps {
  target: HistoryTarget;
}

/** #54: a student's summary, then completed, current and remaining courses. */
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
      <CompletedCoursesSection courses={history.completedCourses} />
      <CurrentCoursesSection courses={history.currentCourses} />
      <RemainingCoursesSection courses={history.remainingCourses} />
    </div>
  );
}
