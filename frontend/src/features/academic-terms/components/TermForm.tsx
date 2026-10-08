import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/ui/button";

import { useTermForm } from "../hooks/useTermForm";
import type { AcademicTerm } from "../types";
import { TermDatesSection } from "./TermDatesSection";
import { TermIdentitySection } from "./TermIdentitySection";

interface TermFormProps {
  /** The term being edited; omit to create a new one. */
  term?: AcademicTerm;
  /** Where to go after saving, and what Cancel returns to. */
  doneHref: string;
}

export function TermForm({ term, doneHref }: TermFormProps) {
  const form = useTermForm(term, doneHref);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit}
      className="flex flex-col gap-6"
    >
      <TermIdentitySection
        academicYear={form.values.academicYear}
        season={form.values.season}
        isLocked={form.isEditing}
        errorFor={form.errorFor}
        onChange={form.setValue}
      />
      <TermDatesSection
        values={form.values}
        errorFor={form.errorFor}
        onChange={form.setValue}
      />

      <div aria-live="polite">{form.error && <Alert>{form.error}</Alert>}</div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={form.isSaving}>
          {form.isSaving
            ? "Saving…"
            : form.isEditing
              ? "Save changes"
              : "Create term"}
        </Button>
        <Button variant="outline" size="lg" render={<Link to={doneHref} />}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
