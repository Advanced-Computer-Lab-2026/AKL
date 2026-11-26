import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import {
  fetchGroup,
  fetchOfferingOptions,
  GroupForm,
  type OfferingOption,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";

const LIST_HREF = "/coordinator/group-schedules";
const DESCRIPTION =
  "A group schedule identifies the lecture slots and all the courses this schedule should cover. Pick every course and fill all of its lecture slots. Tutorials and labs are added per template. A group with templates can no longer be changed.";

function EditGroup({
  groupId,
  options,
}: {
  groupId: string;
  options: OfferingOption[];
}) {
  const { state } = useApiResource(fetchGroup, groupId);
  const title = "Edit Group Schedule";

  if (state.status !== "ready") {
    return (
      <>
        <PageHeader
          title={title}
          description={DESCRIPTION}
          backHref={LIST_HREF}
          backLabel="Back to group schedules"
        />
        {state.status === "loading" ? (
          <IconLoader label="Loading group" />
        ) : (
          <Alert>{state.message}</Alert>
        )}
      </>
    );
  }
  return (
    <GroupForm
      options={options}
      group={state.data}
      doneHref={LIST_HREF}
      title={title}
      description={DESCRIPTION}
    />
  );
}

export function GroupScheduleEditorPage() {
  const { groupId } = useParams();
  const { state } = useApiResource(fetchOfferingOptions);

  return (
    <div className="flex flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
      {state.status !== "ready" && (
        <PageHeader
          title={groupId ? "Edit Group Schedule" : "New Group Schedule"}
          description={DESCRIPTION}
          backHref={LIST_HREF}
          backLabel="Back to group schedules"
        />
      )}

      {state.status === "loading" && <IconLoader label="Loading courses" />}
      {state.status === "error" && <Alert>{state.message}</Alert>}
      {state.status === "ready" &&
        (groupId ? (
          <EditGroup groupId={groupId} options={state.data} />
        ) : (
          <GroupForm
            options={state.data}
            doneHref={LIST_HREF}
            title="New Group Schedule"
            description={DESCRIPTION}
          />
        ))}
    </div>
  );
}
