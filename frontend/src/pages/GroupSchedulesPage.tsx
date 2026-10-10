import * as React from "react";
import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  deleteGroup,
  fetchGroups,
  fetchOfferingOptions,
  GroupTable,
  SchedulePreview,
  type GroupSchedule,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useClientPagination } from "@/hooks/useClientPagination";

export function GroupSchedulesPage() {
  const { token } = useAuth();
  const { state, reload } = useApiResource(fetchGroups);
  const { state: options } = useApiResource(fetchOfferingOptions);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] =
    React.useState<GroupSchedule | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  const {
    pageItems: visibleGroups,
    meta,
    setPage,
    setPageSize,
  } = useClientPagination(state.status === "ready" ? state.data : []);

  const confirmDelete = async () => {
    if (!token || !pendingDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteGroup(token, pendingDelete._id);
      if (selectedId === pendingDelete._id) setSelectedId(null);
      setPendingDelete(null);
      reload();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Could not delete the group.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const selected =
    state.status === "ready"
      ? state.data.find((group) => group._id === selectedId)
      : undefined;
  const parts =
    selected && options.status === "ready"
      ? options.data.flatMap((option) => {
          const entry = selected.entries.find(
            (e) => e.offering === option.offering,
          );
          return entry
            ? [{ option, slotIds: [entry.lectureSlot, entry.lectureSlot2] }]
            : [];
        })
      : [];

  return (
    <div className="flex min-h-0 flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
      <PageHeader
        title="Group Schedules"
        description="The lecture slots and courses a study group of a major and semester covers. Add tutorials and labs in templates."
        action={
          <Button render={<Link to="/coordinator/group-schedules/new" />}>
            New group schedule
          </Button>
        }
      />

      {state.status === "loading" && (
        <Spinner label="Loading group schedules" />
      )}

      {state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {state.status === "ready" &&
        (state.data.length > 0 ? (
          <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
            <div className="flex min-h-0 flex-col gap-3">
              <GroupTable
                groups={visibleGroups}
                selectedId={selectedId}
                onSelect={setSelectedId}
                getEditHref={(id) => `/coordinator/group-schedules/${id}`}
                onDelete={(group) => {
                  setDeleteError(null);
                  setPendingDelete(group);
                }}
                footer={
                  <Pagination
                    meta={meta}
                    onPageChange={setPage}
                    onPageSizeChange={setPageSize}
                  />
                }
              />
            </div>
            <SchedulePreview
              untitled
              parts={parts}
              emptyText={
                selected
                  ? "This group has no lectures yet."
                  : "Select a group to see its lectures."
              }
            />
          </div>
        ) : (
          <Alert variant="info">
            No group schedules yet for the current term. Create the first one.
          </Alert>
        ))}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete group schedule"
        description={
          pendingDelete &&
          `Delete ${pendingDelete.major} semester ${pendingDelete.semester}, group ${pendingDelete.groupNumber}? This cannot be undone.`
        }
        confirmLabel="Delete"
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
