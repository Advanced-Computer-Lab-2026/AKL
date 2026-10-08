import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  StudentGroup,
  formatTerm,
  useAdvisingStudents,
} from "@/features/advising-students";

export function AdvisingStudentsPage() {
  const { state, retry } = useAdvisingStudents();

  if (state.status === "loading") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner label="Loading advising students" />
        Loading advising students…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex max-w-xl flex-col items-start gap-3">
        <Alert>{state.message}</Alert>
        <Button variant="outline" size="lg" onClick={retry}>
          Try again
        </Button>
      </div>
    );
  }

  const { students, term } = state.data;
  const mine = students.filter((student) => student.isMine);
  const others = students.filter((student) => !student.isMine);

  return (
    <div className="flex max-w-6xl flex-col gap-6">
      <div>
        <h2 className="font-heading text-2xl font-semibold">
          Advising students
        </h2>
        <p className="text-sm text-muted-foreground">
          {term
            ? `Every advising student for ${formatTerm(term)}. Yours are listed first.`
            : "No term is in progress, so no schedules are shown yet. Yours are listed first."}
        </p>
      </div>

      <StudentGroup
        title="Your advising students"
        students={mine}
        emptyMessage="You have no advising students assigned yet."
      />
      <StudentGroup
        title="Other advising students"
        students={others}
        emptyMessage="No other advising students."
      />
    </div>
  );
}
