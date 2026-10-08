import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  CoursesTable,
  TotalCreditsSummary,
  useRegisteredCourses,
  type EmptyReason,
} from "@/features/student-courses";

const NOT_FINALIZED_MESSAGE = "Your schedule hasn't been finalized yet.";
const NOT_ASSIGNED_MESSAGE = "Your schedule hasn't been assigned yet.";
const NO_COURSES_MESSAGE = "No registered courses yet.";

const EMPTY_MESSAGES: Record<EmptyReason, string> = {
  NOT_FINALIZED: NOT_FINALIZED_MESSAGE,
  NO_SCHEDULE: NOT_ASSIGNED_MESSAGE,
  NO_TERM: NO_COURSES_MESSAGE,
  EMPTY: NO_COURSES_MESSAGE,
};

function formatTerm(term: { academicYear: string; season: string } | null) {
  if (!term) return null;
  const season = term.season.charAt(0) + term.season.slice(1).toLowerCase();
  return `${season} ${term.academicYear}`;
}

export function StudentCoursesPage() {
  const { state, retry } = useRegisteredCourses();

  return (
    <SectionCard
      className="max-h-full"
      title="Registered courses"
      aside={
        state.status === "ready" && state.data.term ? (
          <span className="text-sm text-muted-foreground">
            {formatTerm(state.data.term)}
          </span>
        ) : undefined
      }
    >
      {state.status === "loading" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner label="Loading your courses" />
          Loading your courses…
        </p>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" size="lg" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" && state.data.courses.length === 0 && (
        <p className="text-base text-muted-foreground">
          {EMPTY_MESSAGES[state.data.emptyReason ?? "EMPTY"]}
        </p>
      )}

      {state.status === "ready" && state.data.courses.length > 0 && (
        <div className="flex min-h-0 flex-col gap-4">
          <TotalCreditsSummary totalCreditHours={state.data.totalCreditHours} />
          <CoursesTable courses={state.data.courses} />
        </div>
      )}
    </SectionCard>
  );
}
