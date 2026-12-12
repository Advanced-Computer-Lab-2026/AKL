import { CalendarDays } from "lucide-react";
import * as React from "react";
import { Link } from "react-router";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import {
  DemoModeButton,
  DemoSchedulesView,
  GenerateSchedulesButton,
  useDemoSchedules,
  DEFAULT_GROUP_SORT,
  deleteGroup,
  fetchGroupsPage,
  fetchOfferingOptions,
  GroupTable,
  SchedulePreview,
  type GroupSchedule,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useServerSortedPage } from "@/hooks/useServerSortedPage";
import { revealStackedPreview } from "@/lib/utils";

export function GroupSchedulesPage() {
  const { token } = useAuth();
  const { isOn: isDemo } = useDemoSchedules();
  const { state, reload, sort, setSort, setPage, setPageSize } =
    useServerSortedPage(fetchGroupsPage, DEFAULT_GROUP_SORT);
  const { state: options } = useApiResource(fetchOfferingOptions);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [pendingDelete, setPendingDelete] =
    React.useState<GroupSchedule | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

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
      ? state.data.items.find((group) => group._id === selectedId)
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
    <div className="flex min-h-0 flex-1 flex-col gap-6 xl:h-[calc(100svh-6.75rem)]">
      <PageHeader
        title="Group Schedules"
        description="The lecture slots and courses a study group of a major and semester covers. Add tutorials and labs in templates."
        action={
          <div className="flex flex-wrap gap-2">
            <DemoModeButton />
            <GenerateSchedulesButton mode="groups" onGenerated={reload} />
            {!isDemo && (
              <Button render={<Link to="/coordinator/group-schedules/new" />}>
                New group schedule
              </Button>
            )}
          </div>
        }
      />

      {isDemo && <DemoSchedulesView mode="groups" />}

      {!isDemo && state.status === "loading" && (
        <IconLoader label="Loading group schedules" />
      )}

      {!isDemo && state.status === "error" && (
        <div className="flex flex-col items-start gap-3">
          <Alert>{state.message}</Alert>
          <Button variant="outline" onClick={reload}>
            Try again
          </Button>
        </div>
      )}

      {!isDemo &&
        state.status === "ready" &&
        (state.data.meta.total > 0 ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]">
            <div className="flex min-h-0 flex-col gap-3">
              <GroupTable
                groups={state.data.items}
                sort={sort}
                onSortChange={setSort}
                selectedId={selectedId}
                onSelect={(id) => {
                  setSelectedId(id);
                  revealStackedPreview("group-schedule-preview");
                }}
                getEditHref={(id) => `/coordinator/group-schedules/${id}`}
                onDelete={(group) => {
                  setDeleteError(null);
                  setPendingDelete(group);
                }}
                footer={
                  <Pagination
                    meta={state.data.meta}
                    onPageChange={setPage}
                    onPageSizeChange={setPageSize}
                  />
                }
              />
            </div>
            <SchedulePreview
              id="group-schedule-preview"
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
          <ListEmptyState
            size="page"
            icon={CalendarDays}
            message="No group schedules yet for the current term. Create the first one."
            className="m-0 rounded-2xl border border-border bg-card"
          />
        ))}
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Delete group schedule?"
        description={
          pendingDelete &&
          `${pendingDelete.major} semester ${pendingDelete.semester}, group ${pendingDelete.groupNumber} will be deleted. This can't be undone.`
        }
        confirmLabel="Delete schedule"
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
