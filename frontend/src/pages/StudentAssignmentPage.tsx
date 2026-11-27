import * as React from "react";
import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Dialog } from "@/components/Dialog";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { IconLoader } from "@/components/IconLoader";
import { SearchFilterBar } from "@/components/SearchFilterBar";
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
      .filter((student) => student.fullName.toLowerCase().includes(term))
      .sort(
        (a, b) =>
          Number(isAssigned(a)) - Number(isAssigned(b)) ||
          a.fullName.localeCompare(b.fullName),
      );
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
        );
        if (!active) return;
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

  const currentAdvisor =
    detail?.assignedAdvisor ?? selectedStudent?.assignedAdvisor;
  const currentAdvisorEmail =
    currentAdvisor?.email ?? currentAdvisor?.fullName ?? undefined;
  const reason = selectedStudent?.advisingReason ?? detail?.advisingReason;

  const columns: DataTableColumn<StudentRow>[] = [
    {
      key: "name",
      header: "Full name",
      isRowHeader: true,
      cell: (student) => (
        <span className="font-semibold">
          <Highlight text={student.fullName} search={search} />
        </span>
      ),
    },
    {
      key: "email",
      header: "Email",
      cell: (student) => student.email,
    },
    {
      key: "advisor",
      header: "Advisor",
      cell: (student) =>
        isAssigned(student) ? (
          <span className="font-semibold">Assigned</span>
        ) : (
          <span className="text-muted-foreground">Not assigned</span>
        ),
    },
    {
      key: "action",
      header: "Action",
      className: "text-right",
      isCardAside: true,
      cell: (student) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => handleSelectStudent(student.id)}
        >
          {isAssigned(student) ? "Reassign" : "Assign"}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {status === "loading" && <IconLoader label="Loading students" />}

      {status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{error}</Alert>
        </div>
      )}

      {status === "ready" && (
        <>
          <SearchFilterBar
            searchValue={search}
            onSearch={(value) => {
              setSearch(value);
              resetPage();
            }}
            searchLabel="Search by student name"
            placeholder="Search by student name"
          />
          <ListPanel
            title="Students"
            isTitleVisible={false}
            description={`${visibleList.length} ${visibleList.length === 1 ? "student" : "students"}`}
            footer={
              visibleList.length > 0 ? (
                <Pagination
                  meta={meta}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              ) : undefined
            }
          >
            {visibleList.length > 0 ? (
              <DataTable
                caption="Students who need an advisor"
                columns={columns}
                rows={visibleStudents}
                getRowKey={(student) => student.id}
              />
            ) : (
              <ListEmptyState
                message={
                  search.trim()
                    ? "No students match your search."
                    : "No students need an advisor."
                }
              />
            )}
          </ListPanel>
        </>
      )}

      {selectedStudent && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSelectedStudentId(null);
          }}
          compact
          title={selectedStudent.fullName}
          subtitle={selectedStudent.email}
        >
          <div className="flex flex-col">
            <p className="text-sm">
              Advising reason:{" "}
              <span className="font-semibold">
                {reason ??
                  (detailLoading ? "Loading..." : "No reason provided.")}
              </span>
            </p>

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
