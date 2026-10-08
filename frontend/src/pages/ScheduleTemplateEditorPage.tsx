import { useParams } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import {
  fetchGroups,
  fetchOfferingOptions,
  fetchTemplate,
  type OfferingOption,
  TemplateForm,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";

const LIST_HREF = "/coordinator/schedule-templates";

function NewTemplate({ options }: { options: OfferingOption[] }) {
  const { state } = useScheduleResource(fetchGroups);

  if (state.status === "loading") return <Spinner label="Loading groups" />;
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  return (
    <TemplateForm options={options} groups={state.data} doneHref={LIST_HREF} />
  );
}

function EditTemplate({
  templateId,
  options,
}: {
  templateId: string;
  options: OfferingOption[];
}) {
  const { state } = useApiResource(fetchTemplate, templateId);

  if (state.status === "loading") return <Spinner label="Loading template" />;
  if (state.status === "error") return <Alert>{state.message}</Alert>;
  return (
    <TemplateForm
      options={options}
      groups={[]}
      template={state.data}
      doneHref={LIST_HREF}
    />
  );
}

export function ScheduleTemplateEditorPage() {
  const { templateId } = useParams();
  const { state } = useApiResource(fetchOfferingOptions);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-heading text-3xl font-semibold">
          {templateId ? "Edit template" : "New template"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Choose a group schedule, then pick this template&apos;s tutorial and
          lab for each course. The group&apos;s lectures are fixed.
        </p>
      </header>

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
