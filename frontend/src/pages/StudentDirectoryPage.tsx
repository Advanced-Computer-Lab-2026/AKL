import * as React from "react";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  StudentDirectoryTable,
  useDirectoryStudents,
} from "@/features/student-directory";

export function StudentDirectoryPage() {
  const { state, retry } = useDirectoryStudents();
  const { user } = useAuth();
  const schedulesBase =
    user?.role === "COORDINATOR" ? "/coordinator/students" : "/admin/users";
  const [searchTerm, setSearchTerm] = React.useState("");

  const filteredStudents =
    state.status === "ready"
      ? state.students.filter((student) => {
          const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
          if (!normalizedSearch) return true;

          return [
            student.studentProfile.studentId,
            student.fullName,
            student.email,
          ].some((value) =>
            value.toLocaleLowerCase().includes(normalizedSearch),
          );
        })
      : [];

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

      {state.status === "ready" && (
        <TextField
          id="student-search"
          label="Search students"
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Search by student ID, full name, or GUC email"
          autoComplete="off"
        />
      )}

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
        (filteredStudents.length > 0 ? (
          <StudentDirectoryTable
            students={filteredStudents}
            getScheduleHref={(id) => `${schedulesBase}/${id}/schedule`}
          />
        ) : searchTerm.trim() ? (
          <Alert variant="info">No students match “{searchTerm.trim()}”.</Alert>
        ) : (
          <Alert variant="info">No GUC students were found.</Alert>
        ))}
    </div>
  );
}
