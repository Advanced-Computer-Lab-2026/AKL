import { CalendarOff } from "lucide-react";
import * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { SelectField } from "@/components/SelectField";
import { IconLoader } from "@/components/IconLoader";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { assignStudentToTemplate, fetchTemplates } from "../api";
import { groupLabel } from "../utils";

interface AssignTemplateFormProps {
  studentId: string;
  /** Only tutorials of this major and semester are offered. */
  major?: string;
  semester?: number;
  /** The student already has a schedule, so this moves them to another tutorial. */
  isReassign?: boolean;
  /** Called after the student has been assigned, so the schedule can reload. */
  onAssigned: () => void;
}

export function AssignTemplateForm({
  studentId,
  major,
  semester,
  isReassign = false,
  onAssigned,
}: AssignTemplateFormProps) {
  const { token } = useAuth();
  const { state } = useApiResource(fetchTemplates);
  const [templateId, setTemplateId] = React.useState("");
  const { isSaving, error, submit } = useFormSubmit();

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    void submit(async () => {
      await assignStudentToTemplate(token, studentId, templateId);
      onAssigned();
    });
  };

  const published =
    state.status === "ready"
      ? state.data.filter(
          (t) =>
            t.publicationStatus === "PUBLISHED" &&
            t.group?.major === major &&
            t.group?.semester === semester,
        )
      : [];

  return (
    <SectionCard
      title={
        isReassign
          ? "Reassign to a schedule tutorial"
          : "Assign to a schedule tutorial"
      }
      className="shrink-0"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Gives the student a published tutorial as their schedule, with its
          lecture, tutorial and lab fixed. Only tutorials of the student&apos;s
          major and semester are listed.
        </p>
        {state.status === "loading" && (
          <IconLoader label="Loading tutorials" size="sm" />
        )}
        {state.status === "error" && <Alert>{state.message}</Alert>}
        {state.status === "ready" && published.length === 0 && (
          <ListEmptyState
            icon={CalendarOff}
            message={`No published tutorials for ${major} semester ${semester} yet.`}
            className="m-0"
          />
        )}
        {state.status === "ready" && published.length > 0 && (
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
                  {template.group ? groupLabel(template.group) : "Group"} ·
                  Tutorial {template.templateIdentifier}
                </option>
              ))}
            </SelectField>
          </div>
        )}
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div>
          <Button type="submit" disabled={isSaving || templateId === ""}>
            {isSaving
              ? isReassign
                ? "Reassigning…"
                : "Assigning…"
              : isReassign
                ? "Reassign"
                : "Assign"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
