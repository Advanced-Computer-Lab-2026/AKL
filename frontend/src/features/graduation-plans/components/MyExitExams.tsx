import { ListPanel } from "@/components/ListPanel";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";
import { formatDate } from "@/lib/dateTime";

import { fetchMyExitExams } from "../api";
import { EXIT_EXAM_REASON_LABEL } from "../exitExamLabels";
import { ExitExamStatusPill } from "./ExitExamStatusPill";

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
            <ul className="flex flex-col divide-y divide-border">
              {requests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {request.course.courseCode}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {request.course.name}
                      </span>
                    </p>
                    <ExitExamStatusPill status={request.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Requested {formatDate(request.createdAt)}
                    {request.requestedBy
                      ? ` by ${request.requestedBy.fullName}`
                      : ""}{" "}
                    · {EXIT_EXAM_REASON_LABEL[request.reason]}
                  </p>
                  {request.status === "PENDING" ? (
                    <p className="text-sm">
                      Waiting for the coordinator&apos;s decision.
                    </p>
                  ) : (
                    <p className="text-sm">
                      <span className="font-semibold">
                        Coordinator&apos;s response
                        {request.decidedAt
                          ? `, ${formatDate(request.decidedAt)}`
                          : ""}
                        :
                      </span>{" "}
                      {request.responseNote ||
                        (request.status === "APPROVED"
                          ? "Approved, with no note."
                          : "Rejected, with no note.")}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </ListPanel>
        )
      }
    </ResourceContent>
  );
}
