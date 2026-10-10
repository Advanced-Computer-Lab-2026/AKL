import * as React from "react";
import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { Pagination } from "@/components/Pagination";
import { Spinner } from "@/components/Spinner";
import { SectionCard } from "@/components/SectionCard";
import { TextField } from "@/components/TextField";
import { AdvisorAssignmentForm } from "@/features/advisor-management";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/api";
import { useClientPagination } from "@/hooks/useClientPagination";
import { Button } from "@/components/ui/button";

interface AdvisorRef {
  fullName?: string;
  email?: string;
}

/** The server shape, tolerant of fields being top-level or under studentProfile. */
interface RawStudent {
  id?: string;
  _id?: string;
  fullName?: string;
  email?: string;
  studentType?: string;
  advisingReason?: string;
  reason?: string;
  assignedAdvisor?: AdvisorRef | null;
  studentProfile?: {
    studentType?: string;
    advisingReason?: string;
    reason?: string;
    assignedAdvisor?: AdvisorRef | null;
  } | null;
}

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  studentType?: string;
  advisingReason?: string;
  assignedAdvisor: AdvisorRef | null;
}

/**
 * The one place that maps server field names to what this page uses.
 * If a name differs on your backend, change it here only.
 */
function normalizeStudent(raw: RawStudent): StudentRow {
  const profile = raw.studentProfile ?? {};
  return {
    id: raw.id ?? raw._id ?? "",
    fullName: raw.fullName ?? "",
    email: raw.email ?? "",
    studentType: raw.studentType ?? profile.studentType,
    advisingReason:
      raw.advisingReason ??
      profile.advisingReason ??
      raw.reason ??
      profile.reason,
    assignedAdvisor: raw.assignedAdvisor ?? profile.assignedAdvisor ?? null,
  };
}

function isAssigned(student: StudentRow) {
  return Boolean(
    student.assignedAdvisor?.email || student.assignedAdvisor?.fullName,
  );
}

export function StudentAssignmentPage() {
  const { token } = useAuth();
  const [students, setStudents] = React.useState<StudentRow[]>([]);
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading",
  );
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [selectedStudentId, setSelectedStudentId] = React.useState<
    string | null
  >(null);
  const [detail, setDetail] = React.useState<StudentRow | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  // Only students who need an advisor (not NORMAL students), filtered by name.
  const visibleList = React.useMemo(() => {
    const term = search.trim().toLowerCase();
    return students
      .filter((student) => student.studentType !== "NORMAL")
      .filter((student) => student.fullName.toLowerCase().includes(term));
  }, [students, search]);

  const {
    pageItems: visibleStudents,
    meta,
    setPage,
    setPageSize,
    resetPage,
  } = useClientPagination(visibleList, 10);

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiRequest<RawStudent[]>(
          "/students?studentType=ADVISING&limit=1000",
          { token },
        );        if (!active) return;
        setStudents(data.map(normalizeStudent));
        setStatus("ready");
      } catch (e: unknown) {
        if (!active) return;
        setError(
          e instanceof Error ? e.message : "An unexpected error occurred",
        );
        setStatus("error");
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const selectedStudent =
    students.find((student) => student.id === selectedStudentId) ?? null;

  async function handleSelectStudent(studentId: string) {
    setSelectedStudentId(studentId);
    setDetail(null);
    setDetailLoading(true);
    try {
      const raw = await apiRequest<RawStudent>(`/students/${studentId}`, {
        token,
      });
      setDetail(normalizeStudent(raw));
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }

  function handleAssigned(advisor: { fullName: string; email: string }) {
    if (!selectedStudentId) return;
    setStudents((prev) =>
      prev.map((student) =>
        student.id === selectedStudentId
          ? { ...student, assignedAdvisor: advisor }
          : student,
      ),
    );
    setDetail((prev) => (prev ? { ...prev, assignedAdvisor: advisor } : prev));
  }

  const currentAdvisor = detail?.assignedAdvisor ?? selectedStudent?.assignedAdvisor;
  const currentAdvisorEmail =
    currentAdvisor?.email ?? currentAdvisor?.fullName ?? undefined;
  const reason = selectedStudent?.advisingReason ?? detail?.advisingReason;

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
        <SectionCard title="Students">
          <div className="mb-4 max-w-sm">
            <TextField
              id="student-search"
              label="Search by student name"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                resetPage();
              }}
              placeholder="Type a student name"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-border bg-muted text-xs font-semibold uppercase">
                  <th className="px-3 py-2">Full Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Advisor</th>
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
                    <td className="px-3 py-2">
                      {isAssigned(student) ? (
                        <span className="font-semibold">Assigned</span>
                      ) : (
                        <span className="text-muted-foreground">
                          Not assigned
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSelectStudent(student.id)}
                      >
                        {isAssigned(student) ? "Reassign" : "Assign"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {visibleList.length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {search.trim()
                ? "No students match your search."
                : "No students need an advisor."}
            </p>
          )}

          {visibleList.length > 0 && (
            <Pagination
              meta={meta}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </SectionCard>
      )}

      {selectedStudent && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSelectedStudentId(null);
          }}
          overline="Selected student"
          title={selectedStudent.fullName}
          subtitle={selectedStudent.email}
        >
          <div className="flex flex-col gap-5">
            <div>
              <h3 className="text-sm font-semibold">Advising reason</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {reason ??
                  (detailLoading ? "Loading..." : "No reason provided.")}
              </p>
            </div>

            <AdvisorAssignmentForm
              key={selectedStudent.id}
              studentId={selectedStudent.id}
              currentAdvisorEmail={currentAdvisorEmail}
              onSuccess={handleAssigned}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}