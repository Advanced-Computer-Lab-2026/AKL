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
import { scheduleGroupLabel } from "../utils";

interface ReassignStudentButtonProps {
  studentId: string;
  /** The student's current schedule: its group and tutorial are left out of the choices. */
  schedule: ScheduleView;
  /** Only groups of this major and semester are offered. */
  major?: string;
  semester?: number;
  /** Called after the move, so the schedule can reload. */
  onReassigned: () => void;
}

interface NewGroupFieldProps
  extends Pick<ReassignStudentButtonProps, "schedule" | "major" | "semester"> {
  value: string;
  disabled: boolean;
  onChange: (templateId: string) => void;
}

/** The groups the student can move to. It's inside the dialog, so they load when it opens. */
function NewGroupField({
  schedule,
  major,
  semester,
  value,
  disabled,
  onChange,
}: NewGroupFieldProps) {
  const { state } = useApiResource(fetchTemplates);

  if (state.status === "loading") {
    return <IconLoader label="Loading groups" size="sm" />;
  }
  if (state.status === "error") return <Alert>{state.message}</Alert>;

  const others = state.data.filter(
    (t) =>
      t.publicationStatus === "PUBLISHED" &&
      t.group?.major === major &&
      t.group?.semester === semester &&
      !(
        t.group?.groupNumber === schedule.groupNumber &&
        t.templateIdentifier === schedule.tutorial
      ),
  );
  if (others.length === 0) {
    return (
      <Alert variant="info">
        There&apos;s no other published group for {major} semester {semester}.
      </Alert>
    );
  }
  return (
    <SelectField
      id="reassign-new-group"
      label="New group"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">Choose a group…</option>
      {others.map((template) => (
        <option key={template._id} value={template._id}>
          Group {template.group?.groupNumber} · Tutorial{" "}
          {template.templateIdentifier}
        </option>
      ))}
    </SelectField>
  );
}

/**
 * Req 30 (reassign): moves a normal student who already has a schedule to
 * another published group of their major and semester. Sits at the top right
 * of the schedule card.
 */
export function ReassignStudentButton({
  studentId,
  schedule,
  major,
  semester,
  onReassigned,
}: ReassignStudentButtonProps) {
  const { token } = useAuth();
  const [isOpen, setIsOpen] = React.useState(false);
  const [templateId, setTemplateId] = React.useState("");
  const { isSaving, error, submit, reset } = useFormSubmit();

  const open = () => {
    reset();
    setTemplateId("");
    setIsOpen(true);
  };

  const confirm = () => {
    if (!token || !templateId) return;
    void submit(async () => {
      await assignStudentToTemplate(token, studentId, templateId);
      toast.success("Student reassigned.");
      setIsOpen(false);
      onReassigned();
    });
  };

  return (
    <>
      <Button onClick={open}>Reassign</Button>
      <Dialog
        open={isOpen}
        onOpenChange={(next) => !isSaving && setIsOpen(next)}
        title="Reassign this student?"
        subtitle={schedule.student.fullName}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Replaces the student&apos;s schedule with the new group&apos;s
            lectures, tutorials and labs, and frees their seats in the sessions
            they leave. Only published groups of their major and semester are
            listed.
          </p>
          <TextField
            id="reassign-current-group"
            label="Current group"
            value={scheduleGroupLabel(schedule) ?? "None"}
            readOnly
            // Information only: focus goes straight to the choice below.
            tabIndex={-1}
            className="bg-muted text-muted-foreground"
          />
          <NewGroupField
            schedule={schedule}
            major={major}
            semester={semester}
            value={templateId}
            disabled={isSaving}
            onChange={setTemplateId}
          />
          <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
            <Button disabled={isSaving || templateId === ""} onClick={confirm}>
              {isSaving ? "Reassigning…" : "Confirm"}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
