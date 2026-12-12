import * as React from "react";
import { toast } from "sonner";

import { Alert } from "@/components/Alert";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { previewDemo } from "../api";
import { addDemoPlan } from "../demoSchedules";

const MAJORS = ["CS", "DMET"] as const;

/** Generates groups and their templates for a cohort and keeps them in this browser only. */
export function DemoGeneratorPanel({
  onGenerated,
}: {
  onGenerated: () => void;
}) {
  const { token } = useAuth();
  const [major, setMajor] = React.useState<string>(MAJORS[0]);
  const [semester, setSemester] = React.useState("5");
  const [cohortSize, setCohortSize] = React.useState("20");
  const [groupCount, setGroupCount] = React.useState("");
  const [templatesPerGroup, setTemplatesPerGroup] = React.useState("");
  const { isSaving, error, submit } = useFormSubmit();

  const generate = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    void submit(async () => {
      const plan = await previewDemo(token, {
        major,
        semester: Number(semester),
        cohortSize: Number(cohortSize),
        ...(groupCount ? { groupCount: Number(groupCount) } : {}),
        ...(templatesPerGroup
          ? { templatesPerGroup: Number(templatesPerGroup) }
          : {}),
      });
      addDemoPlan(plan);
      toast.success(
        `Demo: ${plan.groups.length} groups and ${plan.templateCount} templates, kept in this browser only.`,
      );
      onGenerated();
    });
  };

  return (
    <form className="grid gap-3 md:grid-cols-2" onSubmit={generate}>
      <SelectField
        id="demo-major"
        label="Major"
        value={major}
        onChange={(event) => setMajor(event.target.value)}
      >
        {MAJORS.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </SelectField>
      <TextField
        id="demo-semester"
        label="Semester"
        type="number"
        min={1}
        max={10}
        required
        value={semester}
        onChange={(event) => setSemester(event.target.value)}
      />
      <TextField
        id="demo-cohort"
        label="Students"
        type="number"
        min={1}
        required
        value={cohortSize}
        onChange={(event) => setCohortSize(event.target.value)}
      />
      <TextField
        id="demo-groups"
        label="Number of groups"
        type="number"
        min={1}
        placeholder="Minimum"
        value={groupCount}
        onChange={(event) => setGroupCount(event.target.value)}
      />
      <TextField
        id="demo-templates"
        label="Tutorials per group"
        type="number"
        min={1}
        max={999}
        placeholder="Minimum"
        value={templatesPerGroup}
        onChange={(event) => setTemplatesPerGroup(event.target.value)}
      />
      <p className="self-end pb-2 text-sm text-muted-foreground">
        Nothing is saved to the database. The free seats of the real term limit
        how many students fit.
      </p>
      <div aria-live="polite" className="empty:hidden md:col-span-2">
        {error && <Alert>{error}</Alert>}
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={isSaving}>
          Generate demo
        </Button>
      </div>
    </form>
  );
}
