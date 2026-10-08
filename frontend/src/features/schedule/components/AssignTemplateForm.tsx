import * as React from "react";

import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";

import { assignStudentToTemplate, fetchTemplates } from "../api";
import { groupLabel } from "../utils";

interface AssignTemplateFormProps {
  studentId: string;
  /** Called after the student has been assigned, so the schedule can reload. */
  onAssigned: () => void;
}

export function AssignTemplateForm({
  studentId,
  onAssigned,
}: AssignTemplateFormProps) {
  const { token } = useAuth();
  const { state } = useApiResource(fetchTemplates);
  const [templateId, setTemplateId] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setIsSaving(true);
    try {
      await assignStudentToTemplate(token, studentId, templateId);
      onAssigned();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not assign.");
    } finally {
      setIsSaving(false);
    }
  };

  const published =
    state.status === "ready"
      ? state.data.filter((t) => t.publicationStatus === "PUBLISHED")
      : [];

  return (
    <SectionCard title="Assign to a schedule tutorial" className="shrink-0">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Gives the student a published tutorial as their schedule, with its
          lecture, tutorial and lab fixed. The template must match the
          student&apos;s major and semester. Normal students only.
        </p>
        {state.status === "loading" && <Spinner label="Loading tutorials" />}
        {state.status === "error" && <Alert>{state.message}</Alert>}
        {state.status === "ready" && (
          <div className="max-w-md">
            <SelectField
              id="assign-tutorial"
              label="Tutorial"
              required
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              <option value="">Choose a tutorial…</option>
              {published.map((template) => (
                <option key={template._id} value={template._id}>
                  {template.group ? groupLabel(template.group) : "Group"} ·{" "}
                  {template.templateIdentifier}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div>
          <Button type="submit" disabled={isSaving || templateId === ""}>
            {isSaving ? "Assigning…" : "Assign"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
