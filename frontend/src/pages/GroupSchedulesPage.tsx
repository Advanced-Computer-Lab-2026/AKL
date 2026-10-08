import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  fetchGroups,
  GroupTable,
  useScheduleResource,
} from "@/features/schedule";

export function GroupSchedulesPage() {
  const { state, reload } = useScheduleResource(fetchGroups);

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold">
            Group schedules
          </h1>
          <p className="mt-1 text-muted-foreground">
            The lectures shared by a study group of a major and semester. Add
            tutorials and labs in templates.
          </p>
        </div>
        <Button render={<Link to="/coordinator/group-schedules/new" />}>
          New group schedule
        </Button>
      </header>

      {state.status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner label="Loading group schedules" />
          Loading group schedules…
        </p>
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
          <GroupTable
            groups={state.data}
            getEditHref={(id) => `/coordinator/group-schedules/${id}`}
          />
        ) : (
          <Alert variant="info">
            No group schedules yet for the current term. Create the first one.
          </Alert>
        ))}
    </div>
  );
}
