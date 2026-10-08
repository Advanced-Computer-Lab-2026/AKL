import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { PageHeader } from "@/components/PageHeader";
import { Spinner } from "@/components/Spinner";
import {
  fetchGroups,
  fetchOfferingOptions,
  fetchTemplate,
  fetchTemplates,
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
  const { state: groups } = useApiResource(fetchGroups);
  const { state: templates } = useApiResource(fetchTemplates);
  const title = "New template";

  if (groups.status !== "ready" || templates.status !== "ready") {
    const failed = [groups, templates].find((s) => s.status === "error");
    return (
      <>
        <PageHeader title={title} description={DESCRIPTION} />
        {failed?.status === "error" ? (
          <Alert>{failed.message}</Alert>
        ) : (
          <Spinner label="Loading groups" />
        )}
      </>
    );
  }
  return (
    <TemplateForm
      options={options}
      groups={groups.data}
      existing={templates.data}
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
  const title = "Edit template";

  if (state.status !== "ready" || groups.status !== "ready") {
    const failed = [state, groups].find((s) => s.status === "error");
    return (
      <>
        <PageHeader title={title} description={DESCRIPTION} />
        {failed?.status === "error" ? (
          <Alert>{failed.message}</Alert>
        ) : (
          <Spinner label="Loading template" />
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
          title={templateId ? "Edit template" : "New template"}
          description={DESCRIPTION}
        />
      )}

      {state.status === "loading" && <Spinner label="Loading courses" />}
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
