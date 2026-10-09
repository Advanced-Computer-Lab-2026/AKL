import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

import { saveMyPreferences } from "../api";
import {
  MAX_ITEMS,
  newDraft,
  toDraft,
  toInput,
  validateDraft,
  type DraftItem,
} from "../draft";
import type { SubmittedPreferences } from "../types";

const UNEXPECTED_ERROR =
  "Your preferences couldn't be saved. Please try again.";

/**
 * Editing state for the student's preferences. Starts from what they saved;
 * give the form a `key` per saved version so a save resets it.
 */
export function usePreferencesForm(
  saved: SubmittedPreferences | null,
  onSaved: () => void,
) {
  const { token } = useAuth();
  const [drafts, setDrafts] = React.useState<DraftItem[]>(
    () => saved?.items.map(toDraft) ?? [],
  );
  const [note, setNote] = React.useState(saved?.note ?? "");
  const [showErrors, setShowErrors] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const errors = new Map(
    drafts.map((draft) => [draft.key, validateDraft(draft)] as const),
  );
  const invalidCount = [...errors.values()].filter(Boolean).length;

  const update = (key: string, patch: Partial<DraftItem>) =>
    setDrafts((current) =>
      current.map((draft) =>
        draft.key === key ? { ...draft, ...patch } : draft,
      ),
    );

  const add = () => setDrafts((current) => [...current, newDraft()]);

  const remove = (key: string) =>
    setDrafts((current) => current.filter((draft) => draft.key !== key));

  /** Moves a preference one place up (-1) or down (+1) in priority. */
  const move = (key: string, direction: -1 | 1) =>
    setDrafts((current) => {
      const from = current.findIndex((draft) => draft.key === key);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });

  const submit = async () => {
    setFormError(null);
    if (invalidCount > 0) {
      setShowErrors(true);
      setFormError(
        `Fix ${invalidCount === 1 ? "1 preference" : `${invalidCount} preferences`} before saving.`,
      );
      return;
    }

    setIsSaving(true);
    try {
      const trimmedNote = note.trim();
      await saveMyPreferences(token, {
        items: drafts.map((draft, index) => toInput(draft, index + 1)),
        ...(trimmedNote ? { note: trimmedNote } : {}),
      });
      onSaved();
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : UNEXPECTED_ERROR,
      );
      setIsSaving(false);
    }
  };

  return {
    drafts,
    note,
    setNote,
    errors: showErrors ? errors : new Map<string, string | null>(),
    canAdd: drafts.length < MAX_ITEMS,
    isSaving,
    formError,
    add,
    remove,
    move,
    update,
    submit,
  };
}
