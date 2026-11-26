import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { IconLoader } from "@/components/IconLoader";
import {
  fetchGroups,
  fetchOfferingOptions,
  fetchTemplate,
  type OfferingOption,
  TemplateForm,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";

const LIST_HREF = "/coordinator/schedule-templates";
const DESCRIPTION =
  "Choose a group schedule, then pick this template's tutorial and lab for each course. The group's lectures are fixed.";

interface NewTemplateProps {
  options: OfferingOption[];
}

function NewTemplate({ options }: NewTemplateProps) {
  const { state } = useApiResource(fetchGroups);
  const title = "New Template";

  if (state.status !== "ready") {
    return (
      <>
        <PageHeader
          title={title}
          description={DESCRIPTION}
          backHref={LIST_HREF}
          backLabel="Back to template schedules"
        />
        {state.status === "loading" ? (
          <IconLoader label="Loading groups" />
        ) : (
          <Alert>{state.message}</Alert>
        )}
      </>
    );
  }
  return (
    <TemplateForm
      options={options}
      groups={state.data}
      doneHref={LIST_HREF}
      title={title}
      description={DESCRIPTION}
    />
  );
}

interface EditTemplateProps extends NewTemplateProps {
  templateId: string;
}

function EditTemplate({ templateId, options }: EditTemplateProps) {
  const { state } = useApiResource(fetchTemplate, templateId);
  const { state: groups } = useApiResource(fetchGroups);
  const title = "Edit Template";

  if (state.status !== "ready" || groups.status !== "ready") {
    const failed = [state, groups].find((s) => s.status === "error");
    return (
      <>
        <PageHeader
          title={title}
          description={DESCRIPTION}
          backHref={LIST_HREF}
          backLabel="Back to template schedules"
        />
        {failed?.status === "error" ? (
          <Alert>{failed.message}</Alert>
        ) : (
          <IconLoader label="Loading template" />
        )}
      </>
    );
  }
  return (
    <TemplateForm
      options={options}
      groups={groups.data}
      template={state.data}
      doneHref={LIST_HREF}
      title={title}
      description={DESCRIPTION}
    />
  );
}

export function ScheduleTemplateEditorPage() {
  const { templateId } = useParams();
  const { state } = useApiResource(fetchOfferingOptions);

  return (
    <div className="flex flex-col gap-6 xl:h-[calc(100svh-3.5rem)]">
      {state.status !== "ready" && (
        <PageHeader
          title={templateId ? "Edit Template" : "New Template"}
          description={DESCRIPTION}
          backHref={LIST_HREF}
          backLabel="Back to template schedules"
        />
      )}

      {state.status === "loading" && <IconLoader label="Loading courses" />}
      {state.status === "error" && <Alert>{state.message}</Alert>}
      {state.status === "ready" &&
        (templateId ? (
          <EditTemplate templateId={templateId} options={state.data} />
        ) : (
          <NewTemplate options={state.data} />
        ))}
    </div>
  );
}
