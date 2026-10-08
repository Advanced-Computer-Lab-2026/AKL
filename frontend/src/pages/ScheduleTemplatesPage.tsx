import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import {
  fetchTemplates,
  TemplateTable,
} from "@/features/schedule";
import { useApiResource } from "@/hooks/useApiResource";

export function ScheduleTemplatesPage() {
  const { state, reload } = useApiResource(fetchTemplates);

  return (
    <div className="flex max-w-[min(100%,1400px)] flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold">
            Schedule templates
          </h1>
          <p className="mt-1 text-muted-foreground">
            Standard weekly schedules for normal students, by major, semester
            and study group.
          </p>
        </div>
        <Button render={<Link to="/coordinator/schedules/new" />}>
          New template
        </Button>
      </header>

      {state.status === "loading" && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Spinner label="Loading templates" />
          Loading templates…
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
          <TemplateTable
            templates={state.data}
            getEditHref={(id) => `/coordinator/schedules/${id}`}
          />
        ) : (
          <Alert variant="info">
            No templates yet for the current term. Create the first one.
          </Alert>
        ))}
    </div>
  );
}
