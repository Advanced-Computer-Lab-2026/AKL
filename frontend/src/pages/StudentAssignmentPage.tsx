import * as React from "react";
import { Alert } from "@/components/Alert";
import { Pagination } from "@/components/Pagination";
import { Spinner } from "@/components/Spinner";
import { SectionCard } from "@/components/SectionCard";
import { AdvisorAssignmentForm } from "@/features/advisor-management";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import { useClientPagination } from "@/hooks/useClientPagination";
import { Button } from "@/components/ui/button";
interface StudentRow {
  id: string;
  fullName: string;
  email: string;
}

export function StudentAssignmentPage() {
  const { token } = useAuth();
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = React.useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = React.useState<
    string | null
  >(null);
  const [currentAdvisorEmail, setCurrentAdvisorEmail] = React.useState<
    string | null
  >(null);
  const {
    pageItems: visibleStudents,
    meta,
    setPage,
    setPageSize,
  } = useClientPagination(students);


  React.useEffect(() => {
    let isCancelled = false;
    apiRequest<StudentRow[]>("/students", { token })
      .then((data) => {
        if (!isCancelled) {
          setStudents(data);
          setStatus("ready");
        }
      })
      .catch((e: unknown) => {
        if (!isCancelled) {
          setError(e instanceof Error ? e.message : "An unexpected error occurred");
          setStatus("error");
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [token]);

  async function handleSelectStudent(studentId: string) {
    setSelectedStudentId(studentId);
    setCurrentAdvisorEmail(null);
    try {
      const student = await apiRequest<{
        studentProfile?: { assignedAdvisor?: { email?: string } };
      }>(`/students/${studentId}`, {
        token,
      });
      setCurrentAdvisorEmail(
        student.studentProfile?.assignedAdvisor?.email ?? null,
      );
    } catch {
      setCurrentAdvisorEmail(null);
    }
  }

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          Advisor Assignments
        </h1>
        <p className="mt-1 text-muted-foreground">
          Assign or reassign advisors to advising students.
        </p>
      </header>

      {status === "loading" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner /> Loading students...
        </p>
      )}

      {status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{error}</Alert>
        </div>
      )}

      {status === "ready" && (
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex-1">
            <SectionCard title="Students">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-y border-border bg-muted text-xs font-semibold uppercase">
                      <th className="px-3 py-2">Full Name</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleStudents.map((student) => (
                      <tr
                        key={student.id}
                        className="border-b border-border last:border-b-0 hover:bg-muted/50"
                      >
                        <td className="px-3 py-2">{student.fullName}</td>
                        <td className="px-3 py-2">{student.email}</td>
                        <td className="px-3 py-2 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleSelectStudent(student.id)}
                          >
                            Assign
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {students.length > 0 && (
                <Pagination
                  meta={meta}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              )}
            </SectionCard>
          </div>

          <div className="w-full max-w-md">
            {selectedStudentId ? (
              <SectionCard title="Assign Advisor">
                <AdvisorAssignmentForm
                  studentId={selectedStudentId}
                  currentAdvisorEmail={currentAdvisorEmail ?? undefined}
                  onSuccess={() => {
                    // Update local currentAdvisorEmail if we want, or just refresh
                    handleSelectStudent(selectedStudentId);
                  }}
                />
              </SectionCard>
            ) : (
              <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">
                Select a student from the list to assign an advisor.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
