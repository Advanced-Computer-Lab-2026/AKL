import { DataTable, type DataTableColumn } from "@/components/DataTable";
import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { CourseName } from "@/features/academic-history";
import { useApiResource } from "@/hooks/useApiResource";
import { formatDate } from "@/lib/dateTime";

import { fetchMyExitExams, type ExitExam } from "../api";
import { EXIT_EXAM_REASON_LABEL } from "../exitExamLabels";
import { ExitExamStatusPill } from "./ExitExamStatusPill";

/** What the coordinator answered: the note, or when there is none, the decision alone. */
function response(request: ExitExam) {
  if (request.status === "PENDING") {
    return (
      <span className="text-muted-foreground">
        Waiting for the coordinator&apos;s decision.
      </span>
    );
  }
  return (
    <>
      <span className="block">
        {request.responseNote ||
          (request.status === "APPROVED"
            ? "Approved, with no note."
            : "Rejected, with no note.")}
      </span>
      {request.decidedAt && (
        <span className="block text-sm text-muted-foreground">
          {formatDate(request.decidedAt)}
        </span>
      )}
    </>
  );
}

const COLUMNS: readonly DataTableColumn<ExitExam>[] = [
  {
    key: "course",
    header: "Course",
    isRowHeader: true,
    cell: ({ course }) => (
      <CourseName
        courseCode={course.courseCode ?? "Removed course"}
        name={course.name ?? ""}
      />
    ),
  },
  {
    key: "status",
    header: "Status",
    isCardAside: true,
    cell: ({ status }) => <ExitExamStatusPill status={status} />,
  },
  {
    key: "requested",
    header: "Requested",
    cell: (request) => (
      <>
        <span className="block">
          {formatDate(request.createdAt)}
          {request.requestedBy ? ` by ${request.requestedBy.fullName}` : ""}
        </span>
        <span className="block text-sm text-muted-foreground">
          {EXIT_EXAM_REASON_LABEL[request.reason]}
        </span>
      </>
    ),
  },
  {
    key: "response",
    header: "Coordinator's response",
    cell: response,
  },
];

/**
 * Req 115: the exit-exam requests the student's advisor sent for them, newest
 * first, with the status and the coordinator's response. Nothing shows when
 * there are none.
 */
export function MyExitExams() {
  const { state, reload } = useApiResource(fetchMyExitExams);

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading your exit-exam requests"
    >
      {({ requests }) =>
        requests.length === 0 ? null : (
          <ListPanel
            title="Exit exam"
            description="Your advisor asked for an exit exam in place of a failed course."
          >
            <DataTable
              caption="Your exit-exam requests"
              columns={COLUMNS}
              rows={requests}
              getRowKey={(request) => request.id}
              minWidthClass="min-w-[40rem]"
            />
          </ListPanel>
        )
      }
    </ResourceContent>
  );
}
