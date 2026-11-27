import * as React from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { SelectField } from "@/components/SelectField";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { formatTerm } from "@/lib/terms";

import { removeBachelorProject, saveBachelorProject } from "../api";
import type { BachelorProjectState, ProjectSeason } from "../types";
import { BachelorEligibilityBlockers } from "./BachelorEligibilityBlockers";

type SavedProject = NonNullable<BachelorProjectState["project"]>;

const PROJECT_STATUS: Record<
  SavedProject["timing"],
  { text: string; tone: "active" | "default" | "muted" }
> = {
  THIS_TERM: { text: "On the schedule ·", tone: "active" },
  UPCOMING: { text: "Planned for", tone: "default" },
  PAST: { text: "Taken in", tone: "muted" },
};

/** What this term gets back when its project is moved away or removed. */
const LIFTED_RULES =
  "gets its normal credit-hour allowance back, without the project's course limit. Courses and extra-hours requests already made stay as they are.";

interface BachelorProjectFormProps {
  studentId: string;
  state: BachelorProjectState;
  canEdit?: boolean;
  /** Called after the project was added, changed or removed. */
  onChanged: () => void;
}

/**
 * Req 60: add the bachelor project to an eligible student and choose the term
 * it is taken in, change that term, or remove it. Only that term's schedule is
 * affected. A student who isn't eligible sees what is missing instead. Give it
 * a `key` of the saved term so a reload starts from the saved value.
 */
export function BachelorProjectForm({
  studentId,
  state,
  canEdit = true,
  onChanged,
}: BachelorProjectFormProps) {
  const { token } = useAuth();
  const { project, eligibility, options, canRemove } = state;
  // A past project's season can be chosen again, so the picker then starts empty.
  const [season, setSeason] = React.useState<ProjectSeason | "">(
    project && project.timing !== "PAST" ? project.season : "",
  );
  const choice = options.find((option) => option.season === season);
  const isSaved =
    choice !== undefined &&
    choice.season === project?.season &&
    choice.academicYear === project.academicYear;
  // Saved earlier for what is now this term, with no draft yet to hold it.
  const needsDraft =
    isSaved && choice.isThisTerm && state.workflowStatus === "NOT_STARTED";
  const isMove = project !== null && !needsDraft;
  const canSave = Boolean(choice?.canChoose) && (!isSaved || needsDraft);
  // Moving this term's project to a later term lifts its rules here, so it is confirmed first.
  const leavesThisTerm =
    project?.timing === "THIS_TERM" && choice !== undefined && !choice.isThisTerm;
  const [isSaving, setIsSaving] = React.useState(false);
  const [isRemoving, setIsRemoving] = React.useState(false);
  const [isConfirmingMove, setIsConfirmingMove] = React.useState(false);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setIsSaving(true);
    try {
      await action();
      toast.success(success);
      setIsRemoving(false);
      setIsConfirmingMove(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't save the change.",
      );
    } finally {
      setIsSaving(false);
      onChanged();
    }
  };

  const save = () => {
    if (!token || !choice) return;
    const term = formatTerm(choice);
    void run(
      () => saveBachelorProject(token, studentId, choice.season),
      isMove
        ? `Bachelor project moved to ${term}.`
        : `Bachelor project ${choice.isThisTerm ? "added" : "saved"} for ${term}.`,
    );
  };

  const remove = () => {
    if (!token) return;
    void run(
      () => removeBachelorProject(token, studentId),
      "Bachelor project removed.",
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone={eligibility.isEligible ? "on" : "off"}>
          {eligibility.isEligible ? "Eligible" : "Not eligible"}
        </StatusPill>
        {project && (
          <StatusPill tone={PROJECT_STATUS[project.timing].tone}>
            {PROJECT_STATUS[project.timing].text} {formatTerm(project)}
          </StatusPill>
        )}
      </div>

      {eligibility.isEligible ? (
        <p className="text-sm">{eligibility.summary}</p>
      ) : (
        <BachelorEligibilityBlockers eligibility={eligibility} />
      )}

      {(eligibility.isEligible || project) &&
        (canEdit ? (
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-56">
              <SelectField
                id="bachelor-season"
                label="Taken in"
                value={season}
                disabled={isSaving || !options.some((option) => option.canChoose)}
                onChange={(event) =>
                  setSeason(event.target.value as ProjectSeason | "")
                }
              >
                <option value="">Choose a term</option>
                {options.map((option) => (
                  <option
                    key={option.season}
                    value={option.season}
                    disabled={!option.canChoose}
                  >
                    {formatTerm(option)}
                    {option.isThisTerm && " (this term)"}
                  </option>
                ))}
              </SelectField>
            </div>
            <Button
              size="lg"
              disabled={isSaving || !canSave}
              onClick={leavesThisTerm ? () => setIsConfirmingMove(true) : save}
            >
              {isSaving
                ? "Saving…"
                : isMove
                  ? "Change term"
                  : choice && !choice.isThisTerm
                    ? "Save for later"
                    : "Add to schedule"}
            </Button>
            {project && (
              <Button
                variant="outline"
                size="lg"
                disabled={!canRemove || isSaving}
                onClick={() => setIsRemoving(true)}
              >
                Remove project
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Only the student&apos;s assigned advisor can change the bachelor
            project.
          </p>
        ))}

      {canEdit && choice && (
        <p className="text-sm text-muted-foreground">
          {choice.isThisTerm
            ? "The project's rules apply to this term's schedule."
            : leavesThisTerm
              ? `The project's rules move to ${formatTerm(choice)}. This term gets its normal credit-hour allowance back, without the project's course limit.`
              : `The project's rules start in ${formatTerm(choice)}. This term's hours and courses don't change.`}
        </p>
      )}

      {state.editBlock && (
        <p className="text-sm text-muted-foreground">{state.editBlock}</p>
      )}

      <ConfirmDialog
        open={isConfirmingMove}
        onOpenChange={setIsConfirmingMove}
        title={`Move the project to ${choice ? formatTerm(choice) : "a later term"}?`}
        description={`This term ${LIFTED_RULES}`}
        confirmLabel="Move project"
        confirmVariant="default"
        isBusy={isSaving}
        onConfirm={save}
      />

      <ConfirmDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title="Remove the bachelor project?"
        description={
          project?.timing === "THIS_TERM"
            ? `This term ${LIFTED_RULES}`
            : "This term's schedule doesn't change."
        }
        confirmLabel="Remove project"
        isBusy={isSaving}
        onConfirm={remove}
      />
    </div>
  );
}
