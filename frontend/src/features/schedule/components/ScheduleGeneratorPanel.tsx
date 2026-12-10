import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import {
  generateGroups,
  generateTemplates,
  previewGroups,
  previewTemplates,
} from "../api";

const MAJORS = ["CS", "DMET"] as const;
/** 600 students per major and semester, 20% of them advising. */
const DEFAULT_COHORT = "480";
const MINIMUM_DELAY_MS = 400;

/**
 * The coordinator's schedule generator form, for one kind at a time: "groups" creates a major and semester's
 * group schedules (lectures), "templates" creates unpublished tutorial templates for the saved groups, both
 * with the fewest gaps. The minimum number of groups (or tutorials per group) is looked up quietly as the
 * inputs change; nothing is saved until Generate.
 */
export function ScheduleGeneratorPanel({
  mode,
  onGenerated,
}: {
  mode: "groups" | "templates";
  /** Called after the schedules were saved, to close the dialog and reload the list behind it. */
  onGenerated: () => void;
}) {
  const { token } = useAuth();
  const [major, setMajor] = React.useState<string>(MAJORS[0]);
  const [semester, setSemester] = React.useState("5");
  const [cohortSize, setCohortSize] = React.useState(DEFAULT_COHORT);
  // Groups mode: the number of groups. Templates mode: tutorials per group.
  const [count, setCount] = React.useState("");
  const [minimum, setMinimum] = React.useState<number | null>(null);
  const [minimumError, setMinimumError] = React.useState<string | null>(null);
  const { isSaving, error, submit } = useFormSubmit();

  React.useEffect(() => {
    if (!token || !Number(semester) || !Number(cohortSize)) return;
    let isCurrent = true;
    const timer = setTimeout(() => {
      (mode === "groups" ? previewGroups : previewTemplates)(token, {
        major,
        semester: Number(semester),
        cohortSize: Number(cohortSize),
      })
        .then((plan) => {
          if (isCurrent) {
            setMinimum(
              (mode === "groups"
                ? plan.minimumGroups
                : plan.minimumTemplatesPerGroup) ?? null,
            );
          }
        })
        .catch((caught: unknown) => {
          if (isCurrent) {
            setMinimumError(
              caught instanceof Error ? caught.message : "Could not plan.",
            );
          }
        });
    }, MINIMUM_DELAY_MS);
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [mode, token, major, semester, cohortSize]);

  // The minimum belongs to the inputs it was looked up for.
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    setMinimum(null);
    setMinimumError(null);
  };

  const isBelowMinimum =
    minimum !== null &&
    count !== "" &&
    Number(count) < minimum;

  const generate = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    void submit(async () => {
      const body = {
        major,
        semester: Number(semester),
        cohortSize: Number(cohortSize),
      };
      if (mode === "groups") {
        const plan = await generateGroups(token, {
          ...body,
          ...(count ? { groupCount: Number(count) } : {}),
        });
        toast.success(`Created ${plan.groups.length} group schedules.`);
      } else {
        const plan = await generateTemplates(token, {
          ...body,
          ...(count ? { templatesPerGroup: Number(count) } : {}),
        });
        toast.success(`Created ${plan.templateCount} unpublished templates.`);
      }
      onGenerated();
    });
  };

  return (
    <form className="grid gap-3 md:grid-cols-2" onSubmit={generate}>
      <SelectField
        id="generator-major"
        label="Major"
        value={major}
        onChange={(event) => edit(setMajor)(event.target.value)}
      >
        {MAJORS.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </SelectField>
      <TextField
        id="generator-semester"
        label="Semester"
        type="number"
        min={1}
        max={10}
        required
        value={semester}
        onChange={(event) => edit(setSemester)(event.target.value)}
      />
      <TextField
        id="generator-cohort"
        label="Students"
        type="number"
        min={1}
        required
        value={cohortSize}
        onChange={(event) => edit(setCohortSize)(event.target.value)}
      />
      <TextField
        id="generator-count"
        label={mode === "groups" ? "Number of groups" : "Tutorials per group"}
        type="number"
        min={minimum ?? 1}
        max={999}
        placeholder={minimum === null ? "Minimum" : `Minimum: ${minimum}`}
        error={
          isBelowMinimum
            ? mode === "groups"
              ? `At least ${minimum}: the lecture halls can't seat the students in fewer.`
              : `At least ${minimum}: the tutorial and lab seats can't be split into fewer.`
            : undefined
        }
        value={count}
        onChange={(event) => setCount(event.target.value)}
      />
      <div aria-live="polite" className="empty:hidden md:col-span-2">
        {(error ?? minimumError) && <Alert>{error ?? minimumError}</Alert>}
      </div>
      <div className="md:col-span-2">
        <Button
          type="submit"
          disabled={isSaving || isBelowMinimum || minimum === null}
        >
          Generate
        </Button>
      </div>
    </form>
  );
}
