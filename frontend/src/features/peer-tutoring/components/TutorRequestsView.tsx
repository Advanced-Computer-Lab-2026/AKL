import { Inbox } from "lucide-react";
import * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { ListPanel } from "@/components/ListPanel";
import { Pagination } from "@/components/Pagination";
import { ResourceContent } from "@/components/ResourceContent";
import { SearchFilterBar } from "@/components/SearchFilterBar";
import { SelectField } from "@/components/SelectField";
import { useApiResource } from "@/hooks/useApiResource";
import { DEFAULT_LIST_PAGE_SIZE } from "@/lib/pagination";

import { decideTutorApplication, fetchTutorApplications } from "../api";
import { usePeerAction } from "../hooks/usePeerAction";
import type { ApplicationFilter, TutorApplicationRow } from "../types";
import { RejectRequestDialog } from "./RejectRequestDialog";
import { TutorRequestCard } from "./TutorRequestCard";

const FILTERS: { value: ApplicationFilter; label: string; count: string; empty: string }[] = [
  { value: "PENDING", label: "Waiting for a decision", count: "waiting", empty: "No requests are waiting. New ones show here." },
  { value: "APPROVED", label: "Approved", count: "approved", empty: "No approved tutors yet." },
  { value: "REJECTED", label: "Not approved", count: "not approved", empty: "No request was rejected." },
  { value: "ALL", label: "All requests", count: "in all", empty: "No student has asked to tutor yet." },
];

/**
 * Coordinator: students' requests to tutor a course they passed, the longest waiting first. Each
 * shows the student's grade and answers; approving puts them live, rejecting needs a reason.
 */
export function TutorRequestsView() {
  const [search, setSearch] = React.useState("");
  const [status, setStatus] = React.useState<ApplicationFilter>("PENDING");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_LIST_PAGE_SIZE);
  const [rejecting, setRejecting] = React.useState<TutorApplicationRow | null>(null);
  const { run, isBusy } = usePeerAction();

  const params = new URLSearchParams({ status, page: String(page), limit: String(pageSize) });
  if (search.trim()) params.set("q", search.trim());
  const resource = useApiResource(fetchTutorApplications, params.toString());
  const filter = FILTERS.find((item) => item.value === status) ?? FILTERS[0];
  const activeCount = (search.trim() ? 1 : 0) + (status !== "PENDING" ? 1 : 0);

  const approve = (request: TutorApplicationRow) =>
    run(
      (token) => decideTutorApplication(token, request.id, { decision: "APPROVED", note: "" }),
      `${request.student.fullName} can now tutor ${request.course.code}.`,
      resource.refresh,
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <SearchFilterBar
        searchValue={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        debounceMs={300}
        maxLength={100}
        searchLabel="Search tutor requests by student or course"
        placeholder="Student name, email or ID, or a course"
        filters={{
          activeCount,
          onClear: () => {
            setSearch("");
            setStatus("PENDING");
            setPage(1);
          },
          panel: (
            <SelectField
              id="filter-tutor-request-status"
              label="Show"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ApplicationFilter);
                setPage(1);
              }}
            >
              {FILTERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </SelectField>
          ),
        }}
      />
      <ResourceContent state={resource.state} onRetry={resource.reload} loadingLabel="Loading tutor requests">
        {({ items, meta }) => (
          <ListPanel
            title="Tutor requests"
            isTitleVisible={false}
            className={items.length === 0 ? "flex-1" : undefined}
            description={
              status === "PENDING"
                ? `${meta.total} waiting for a decision`
                : `${meta.total} ${filter.count} · ${meta.counts.pending} waiting for a decision`
            }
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
                message={search.trim() ? "No tutor request matches this search." : filter.empty}
              />
            ) : (
              <ul className="flex flex-col gap-4 p-4">
                {items.map((request) => (
                  <TutorRequestCard
                    key={request.id}
                    request={request}
                    isBusy={isBusy}
                    onApprove={() => approve(request)}
                    onReject={() => setRejecting(request)}
                  />
                ))}
              </ul>
            )}
          </ListPanel>
        )}
      </ResourceContent>
      {rejecting && (
        <RejectRequestDialog
          request={rejecting}
          onOpenChange={(open) => !open && setRejecting(null)}
          onDecided={resource.refresh}
        />
      )}
    </div>
  );
}
