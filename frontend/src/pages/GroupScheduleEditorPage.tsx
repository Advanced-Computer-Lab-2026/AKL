import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import {
  fetchGroup,
  fetchOfferingOptions,
  GroupForm,
  type OfferingOption,
  useScheduleResource,
} from "@/features/schedule";

const LIST_HREF = "/coordinator/group-schedules";

function EditGroup({
  groupId,
  options,
}: {
  groupId: string;
  options: OfferingOption[];
}) {
  const { state } = useScheduleResource(fetchGroup, groupId);

  if (state.status === "loading") return <Spinner label="Loading group" />;
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  return <GroupForm options={options} group={state.data} doneHref={LIST_HREF} />;
}

export function GroupScheduleEditorPage() {
  const { groupId } = useParams();
  const { state } = useScheduleResource(fetchOfferingOptions);

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          {groupId ? "Edit group schedule" : "New group schedule"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Pick the courses and the lecture shared by the whole study group.
          Tutorials and labs are added per template. A group with templates can
          no longer be changed.
        </p>
      </header>

      {state.status === "loading" && <Spinner label="Loading courses" />}
      {state.status === "error" && <Alert>{state.message}</Alert>}
      {state.status === "ready" &&
        (groupId ? (
          <EditGroup groupId={groupId} options={state.data} />
        ) : (
          <GroupForm options={state.data} doneHref={LIST_HREF} />
        ))}
    </div>
  );
}
