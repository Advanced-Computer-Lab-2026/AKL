import * as React from "react";

import { ApiError, type FieldErrors } from "@/lib/api";

const FIELD_ERRORS_MESSAGE = "Please fix the highlighted fields.";

/**
 * Submit state for a form that saves through the API: a saving flag, one
 * form-level error message and the server's per-field errors. `submit` runs
 * the save and turns an ApiError into that state; on success it just returns,
 * so the caller decides where to go next.
 */
export function useFormSubmit() {
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});

  const submit = async (save: () => Promise<void>) => {
    setError(null);
    setFieldErrors({});
    setIsSaving(true);
    try {
      await save();
    } catch (caught) {
      const serverFieldErrors =
        caught instanceof ApiError ? (caught.fieldErrors ?? {}) : {};
      setFieldErrors(serverFieldErrors);
      setError(
        Object.keys(serverFieldErrors).length > 0
          ? FIELD_ERRORS_MESSAGE
          : caught instanceof Error
            ? caught.message
            : "Could not save.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  /** Clears the error state, e.g. when a dialog that used it is reopened. */
  const reset = () => {
    setError(null);
    setFieldErrors({});
  };

  return { isSaving, error, fieldErrors, submit, reset };
}
