import * as React from "react";
import { Check, X, Inbox } from "lucide-react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { Dialog } from "@/components/Dialog";
import { Highlight } from "@/components/Highlight";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { MultiSelectField } from "@/components/MultiSelectField";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { TextAreaField } from "@/components/TextAreaField";
import { Button } from "@/components/ui/button";
import { formatMajor } from "@/features/advising-students/labels";
import {
  decideExitExam,
  fetchExitExamRequests,
  type ExitExamRow,
} from "@/features/graduation-plans/api";
import { ExitExamStatusPill } from "@/features/graduation-plans/components/ExitExamStatusPill";
import { useAssistantFilterListener } from "@/features/assistant";
import { EXIT_EXAM_REASON_LABEL } from "@/features/graduation-plans/exitExamLabels";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import { formatDate } from "@/lib/dateTime";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

type Outcome = "APPROVED" | "REJECTED";


const columnsFor = (
  search: string,
  onOpen: (row: ExitExamRow) => void,
): readonly DataTableColumn<ExitExamRow>[] => [
  {
    key: "student",
    header: "Student",
    isRowHeader: true,
    cell: (row) => {
      const { student } = row;
      return student ? (
        <div className="min-w-0">
          <button
            type="button"
            data-row-action
            onClick={() => onOpen(row)}
            className="whitespace-nowrap rounded-sm text-left font-semibold underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Highlight text={student.fullName} search={search} />
          </button>
          <p className="text-sm text-muted-foreground tabular-nums">
            {student.studentId && (
              <Highlight text={student.studentId} search={search} />
            )}
            {student.major && ` · ${formatMajor(student.major)}`}
            {student.currentSemester &&
              ` · Semester ${student.currentSemester}`}
          </p>
        </div>
      ) : (
        <button type="button" data-row-action onClick={() => onOpen(row)}>
          —
        </button>
      );
    },
  },
  {
    key: "course",
    header: "Course",
    cell: ({ course }) => (
      <div className="min-w-0">
        <span className="font-semibold whitespace-nowrap">
          <Highlight text={course.courseCode ?? "—"} search={search} />
        </span>
        <p className="text-sm text-muted-foreground">
          <Highlight text={course.name ?? "—"} search={search} />
        </p>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    isCardAside: true,
    cell: ({ status }) => <ExitExamStatusPill status={status} />,
  },
  {
    key: "advisor",
    header: "Advisor",
    cell: ({ requestedBy }) =>
      requestedBy ? (
        <Highlight text={requestedBy.fullName} search={search} />
      ) : (
        "—"
      ),
  },
  {
    key: "requested",
    header: "Requested",
    className: "text-sm whitespace-nowrap tabular-nums",
    cell: ({ createdAt, status, decidedAt }) => (
      <>
        {formatDate(createdAt)}
        {status !== "PENDING" && decidedAt && (
          <span className="block text-muted-foreground">
            {status === "APPROVED" ? "Approved" : "Rejected"}{" "}
            {formatDate(decidedAt)}
          </span>
        )}
      </>
    ),
  },
];

/** One request's details, and the decision while it's pending. */
function RequestDialog({
  row,
  onClose,
  onDecided,
}: {
  row: ExitExamRow | null;
  onClose: () => void;
  onDecided: () => void;
}) {
  const { token } = useAuth();
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const [note, setNote] = React.useState("");
  const [noteError, setNoteError] = React.useState<string>();
  const { isSaving, error, submit } = useFormSubmit();

  const decide = (next: Outcome) => {
    if (!token || !row) return;
    if (next === "REJECTED" && !note.trim()) {
      setOutcome(next);
      setNoteError("Say why, so the advisor knows what to do.");
      return;
    }
    setOutcome(next);
    void submit(async () => {
      await decideExitExam(token, row.id, next, note.trim());
      toast.success(
        next === "APPROVED"
          ? `Exit exam approved. ${row.course.courseCode} no longer needs a term in the plan.`
          : "Exit exam rejected. The advisor has to place the course in a term.",
      );
      onDecided();
    });
  };

  const isPending = row?.status === "PENDING";
  return (
    <Dialog
      open={row !== null}
      onOpenChange={(next) => {
        if (!next && !isSaving) onClose();
      }}
      title={isPending ? "Review exit-exam request" : "Exit-exam request"}
      subtitle={row?.student?.fullName}
    >
      {row && (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold">Course</dt>
              <dd className="text-muted-foreground">
                {row.course.courseCode} · {row.course.name}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Status</dt>
              <dd className="mt-0.5">
                <ExitExamStatusPill status={row.status} />
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Requested by</dt>
              <dd className="text-muted-foreground">
                {row.requestedBy?.fullName ?? "—"}, {formatDate(row.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Reason</dt>
              <dd className="text-muted-foreground">
                {EXIT_EXAM_REASON_LABEL[row.reason]}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-semibold">Explanation</dt>
              <dd className="whitespace-pre-line text-muted-foreground">
                {row.explanation}
              </dd>
            </div>
            {!isPending && (
              <div className="sm:col-span-2">
                <dt className="font-semibold">
                  Response
                  {row.decidedAt ? `, ${formatDate(row.decidedAt)}` : ""}
                  {row.decidedBy ? ` by ${row.decidedBy.fullName}` : ""}
                </dt>
                <dd className="text-muted-foreground">
                  {row.responseNote || "No note."}
                </dd>
              </div>
            )}
          </dl>

          {isPending && (
            <>
              <p className="text-sm text-muted-foreground">
                Approving lets the exit exam stand in for{" "}
                {row.course.courseCode}, so it needs no term in the graduation
                plan. Rejecting means the advisor has to place it in a term
                before submitting the plan.
              </p>
              <TextAreaField
                id="exit-exam-note"
                label="Response note (required to reject)"
                value={note}
                maxLength={1000}
                rows={3}
                error={noteError}
                onChange={(event) => {
                  setNote(event.target.value);
                  if (noteError) setNoteError(undefined);
                }}
              />
              <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  variant="destructive"
                  disabled={isSaving}
                  onClick={() => decide("REJECTED")}
                >
                  <X data-icon="inline-start" aria-hidden="true" />
                  {isSaving && outcome === "REJECTED" ? "Working…" : "Reject"}
                </Button>
                <Button
                  variant="approve"
                  disabled={isSaving}
                  onClick={() => decide("APPROVED")}
                >
                  <Check data-icon="inline-start" aria-hidden="true" />
                  {isSaving && outcome === "APPROVED" ? "Working…" : "Approve"}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}

/**
 * Req 109: every exit-exam request advisors sent, pending first. The coordinator
 * opens one to read the reason and approve or reject it with a note.
 */
export function ExitExamRequestsPage() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<string[]>([]);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [open, setOpen] = React.useState<ExitExamRow | null>(null);

  useAssistantFilterListener("/coordinator/exit-exams", (detail) => {
    if (detail.clear) {
      setSearch("");
      setStatus([]);
      setPage(1);
      return;
    }
    if (typeof detail.search === "string") {
      setSearch(detail.search);
      setPage(1);
    }
    if (detail.filters?.status) {
      const raw = detail.filters.status;
      const nextStatus = Array.isArray(raw)
        ? raw.map(String)
        : String(raw)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      setStatus(nextStatus);
      setPage(1);
    }
  });

  const filters: Record<string, string> = {};
  if (search.trim()) filters.q = search.trim();
  if (status.length > 0) filters.status = status.join(",");
  const query = new URLSearchParams({
    ...filters,
    page: String(page),
    limit: String(pageSize),
  }).toString();
  const resource = useApiResource(fetchExitExamRequests, query);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <PageHeader
        title="Exit Exams"
        description="Exit-exam requests advisors sent for an advising student's one remaining failed course."
      />
      <SearchFilterBar
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search exit-exam requests by student, course or advisor name"
        placeholder="Student name or ID, course code, advisor name"
        filters={{
          activeCount: status.length,
          onClear: () => {
            setStatus([]);
            setPage(1);
          },
          panel: (
            <MultiSelectField
              id="filter-exit-exam-status"
              label="Status"
              placeholder="All statuses"
              value={status}
              onChange={(next) => {
                setStatus(next);
                setPage(1);
              }}
            >
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </MultiSelectField>
          ),
        }}
      />
      <ResourceContent
        state={resource.state}
        onRetry={resource.reload}
        loadingLabel="Loading exit-exam requests"
      >
        {({ items, meta }) => (
          <ListPanel
            title="Exit-exam requests"
            isTitleVisible={false}
            className={items.length === 0 ? "flex-1" : undefined}
            description={`${meta.total} ${meta.total === 1 ? "request" : "requests"}`}
            footer={
              meta.total > 0 ? (
                <Pagination
                  meta={meta}
                  onPageChange={setPage}
                  onPageSizeChange={(next) => {
                    setPageSize(next);
                    setPage(1);
                  }}
                />
              ) : undefined
            }
          >
            {items.length === 0 ? (
              <ListEmptyState
                size="page"
                icon={Inbox}
                message={
                  search.trim() || status.length > 0
                    ? "No exit-exam request matches these filters."
                    : "No exit-exam requests yet."
                }
              />
            ) : (
              <DataTable
                caption="Exit-exam requests"
                columns={columnsFor(filters.q ?? "", setOpen)}
                rows={items}
                getRowKey={(row) => row.id}
                minWidthClass="min-w-[56rem]"
              />
            )}
          </ListPanel>
        )}
      </ResourceContent>
      {/* A new key per request starts the decision form fresh. */}
      <RequestDialog
        key={open?.id ?? "none"}
        row={open}
        onClose={() => setOpen(null)}
        onDecided={() => {
          setOpen(null);
          resource.reload();
        }}
      />
    </div>
  );
}
