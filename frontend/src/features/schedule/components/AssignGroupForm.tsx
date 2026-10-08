import * as React from "react";

import { Alert } from "@/components/Alert";
import { SectionCard } from "@/components/SectionCard";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

import { assignStudentToGroup } from "../api";

interface AssignGroupFormProps {
  studentId: string;
  /** Called after the student has been assigned, so the schedule can reload. */
  onAssigned: () => void;
}

export function AssignGroupForm({
  studentId,
  onAssigned,
}: AssignGroupFormProps) {
  const { token } = useAuth();
  const [groupNumber, setGroupNumber] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  const handleSubmit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setIsSaving(true);
    try {
      await assignStudentToGroup(token, studentId, Number(groupNumber));
      onAssigned();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not assign.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SectionCard title="Assign to a standard group">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Copies the published template for the student&apos;s major, semester
          and group into their schedule. Normal students only.
        </p>
        <div className="max-w-48">
          <TextField
            id="assign-group"
            label="Study group"
            type="number"
            min={1}
            required
            value={groupNumber}
            onChange={(event) => setGroupNumber(event.target.value)}
          />
        </div>
        <div aria-live="polite">{error && <Alert>{error}</Alert>}</div>
        <div>
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Assigning…" : "Assign"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
