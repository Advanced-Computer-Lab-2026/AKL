import { Info, Plus, SlidersHorizontal } from "lucide-react";
import type * as React from "react";

import { ListEmptyState } from "@/components/ListEmptyState";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Button } from "@/components/ui/button";

import { MAX_ITEMS, MAX_NOTE_LENGTH } from "../draft";
import { usePreferencesForm } from "../hooks/usePreferencesForm";
import type { CourseRef, SubmittedPreferences } from "../types";
import { PreferenceItemEditor } from "./PreferenceItemEditor";

interface PreferencesFormProps {
  saved: SubmittedPreferences | null;
  courses: readonly CourseRef[];
  onSaved: () => void;
}

/** #57: rank preferences, add a note, and save before the deadline. */
export function PreferencesForm({
  saved,
  courses,
  onSaved,
}: PreferencesFormProps) {
  const form = usePreferencesForm(saved, onSaved);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void form.submit();
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Preferences aren't guaranteed. They can't override mandatory courses,
        prerequisites, published offerings, capacity, timetable clashes,
        credit-hour limits or approved extra hours. Put the most important one
        first.
      </p>

      {form.drafts.length === 0 ? (
        <ListEmptyState
          icon={SlidersHorizontal}
          message="No preferences yet. Add one, or save with none to clear them."
          className="m-0"
        />
      ) : (
        <ol
          className="flex flex-col gap-3"
          aria-label="Preferences by priority"
        >
          {form.drafts.map((draft, index) => (
            <PreferenceItemEditor
              key={draft.key}
              draft={draft}
              index={index}
              isLast={index === form.drafts.length - 1}
              courses={courses}
              error={form.errors.get(draft.key)}
              onChange={(patch) => form.update(draft.key, patch)}
              onMove={(direction) => form.move(draft.key, direction)}
              onRemove={() => form.remove(draft.key)}
            />
          ))}
        </ol>
      )}

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="self-start"
        disabled={!form.canAdd}
        onClick={form.add}
      >
        <Plus />
        {form.canAdd ? "Add preference" : `At most ${MAX_ITEMS} preferences`}
      </Button>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="preferences-note" className="text-sm font-semibold">
          Note for your advisor (optional)
        </label>
        <textarea
          id="preferences-note"
          rows={3}
          maxLength={MAX_NOTE_LENGTH}
          value={form.note}
          onChange={(event) => form.setNote(event.target.value)}
          className="w-full rounded-lg border border-input bg-card px-3 py-2 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
        />
        <p className="text-right text-xs text-muted-foreground">
          {form.note.length}/{MAX_NOTE_LENGTH}
        </p>
      </div>

      <div aria-live="assertive">
        {form.formError && <Alert>{form.formError}</Alert>}
      </div>

      <Button
        type="submit"
        size="lg"
        className="self-start"
        disabled={form.isSaving}
        aria-busy={form.isSaving}
      >
        {form.isSaving && <Spinner />}
        {form.isSaving ? "Saving…" : "Save preferences"}
      </Button>
    </form>
  );
}
