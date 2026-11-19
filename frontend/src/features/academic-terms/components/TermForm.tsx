import { Link } from "react-router";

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
      className="flex w-full max-w-5xl flex-col gap-5"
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

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
        <p className="text-sm text-muted-foreground">All dates are required.</p>
        <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
          <Button variant="outline" size="lg" render={<Link to={doneHref} />}>
            Cancel
          </Button>
          <Button type="submit" size="lg" disabled={form.isSaving}>
            {form.isSaving
              ? "Saving…"
              : form.isEditing
                ? "Save changes"
                : "Create term"}
          </Button>
        </div>
      </div>
    </form>
  );
}
