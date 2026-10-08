import { Alert } from "@/components/Alert";
import { Button } from "@/components/ui/button";
import {
  StudentDirectoryTable,
  useDirectoryStudents,
} from "@/features/student-directory";
import { Spinner } from "@/components/Spinner";

export function StudentDirectoryPage() {
  const { state, retry } = useDirectoryStudents();

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          Student directory
        </h1>
        <p className="mt-1 text-muted-foreground">
          View every GUC student and their current scheduling workflow.
        </p>
      </header>

      {state.status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner label="Loading students" />
          Loading students…
        </p>
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" &&
        (state.students.length > 0 ? (
          <StudentDirectoryTable students={state.students} />
        ) : (
          <Alert variant="info">No GUC students were found.</Alert>
        ))}
    </div>
  );
}
