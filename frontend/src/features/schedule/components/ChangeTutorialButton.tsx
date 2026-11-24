import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { Dialog } from "@/components/Dialog";
import { IconLoader } from "@/components/IconLoader";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/hooks/useApiResource";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { assignStudentToTemplate, fetchTemplates } from "../api";
import type { ScheduleView } from "../types";
import { groupLabel, scheduleGroupLabel } from "../utils";

interface ChangeTutorialButtonProps {
  studentId: string;
  /** The student's current schedule: its group and tutorial are left out of the choices. */
  schedule: ScheduleView;
  /** Only tutorials of this major and semester are offered. */
  major?: string;
  semester?: number;
  /** Called after the move, so the schedule can reload. */
  onChanged: () => void;
}

/** The move itself, in a dialog that only loads the tutorials once it opens. */
function ChangeTutorialDialog({
  open,
  onOpenChange,
  studentId,
  schedule,
  major,
  semester,
  onChanged,
}: ChangeTutorialButtonProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { token } = useAuth();
  const { state } = useApiResource(fetchTemplates);
  const [templateId, setTemplateId] = React.useState("");
  const { isSaving, error, submit } = useFormSubmit();
  const current = scheduleGroupLabel(schedule);

  const others =
    state.status === "ready"
      ? state.data.filter(
          (t) =>
            t.publicationStatus === "PUBLISHED" &&
            t.group?.major === major &&
            t.group?.semester === semester &&
            !(
              t.group?.groupNumber === schedule.groupNumber &&
              t.templateIdentifier === schedule.tutorial
            ),
        )
      : [];

  const move = () => {
    if (!token || !templateId) return;
    const chosen = others.find((t) => t._id === templateId);
    void submit(async () => {
      await assignStudentToTemplate(token, studentId, templateId);
      toast.success(
        chosen
          ? `Moved to ${chosen.group ? `${groupLabel(chosen.group)} · ` : ""}Tutorial ${chosen.templateIdentifier}.`
          : "Tutorial changed.",
      );
      onOpenChange(false);
      onChanged();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !isSaving) onOpenChange(false);
      }}
      title="Change tutorial"
      subtitle={schedule.student.fullName}
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          The student&apos;s schedule becomes the chosen tutorial, with its
          lecture, tutorial and lab fixed. Only published tutorials of their
          major and semester are listed.
        </p>
        <TextField
          id="current-tutorial"
          label="Current tutorial"
          value={current ?? "None"}
          readOnly
          // Information only: focus goes straight to the choice below.
          tabIndex={-1}
          className="bg-muted text-muted-foreground"
        />
        {state.status === "loading" && (
          <IconLoader label="Loading tutorials" size="sm" />
        )}
        {state.status === "error" && <Alert>{state.message}</Alert>}
        {state.status === "ready" && others.length === 0 && (
          <Alert variant="info">
            There&apos;s no other published tutorial for {major} semester{" "}
            {semester}.
          </Alert>
        )}
        {state.status === "ready" && others.length > 0 && (
          <SelectField
            id="change-tutorial"
            label="New tutorial"
            value={templateId}
            onChange={(event) => setTemplateId(event.target.value)}
          >
            <option value="">Choose a tutorial…</option>
            {others.map((template) => (
              <option key={template._id} value={template._id}>
                {template.group ? groupLabel(template.group) : "Group"} ·
                Tutorial {template.templateIdentifier}
              </option>
            ))}
          </SelectField>
        )}
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button disabled={isSaving || templateId === ""} onClick={move}>
            {isSaving ? "Moving…" : "Move to this tutorial"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Req 30 (reassign): moves a normal student who already has a schedule to
 * another published tutorial of their major and semester. Sits with the
 * schedule's other actions, at the top of the card.
 */
export function ChangeTutorialButton(props: ChangeTutorialButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>Change tutorial</Button>
      {isOpen && (
        <ChangeTutorialDialog
          {...props}
          open={isOpen}
          onOpenChange={setIsOpen}
        />
      )}
    </>
  );
}
