import * as React from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";

import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";
import type { Season } from "@/lib/academic-enums";

import { createTerm, updateTerm } from "../api";
import type { AcademicTerm, TermFormField } from "../types";
import {
  hasErrors,
  toFormValues,
  validateTermForm,
  type TermFormErrors,
  type TermFormValues,
} from "../validation";

/**
 * State and submit logic of the term form. `term` is the term being edited;
 * leave it out to create a new one. On success it navigates to `doneHref`.
 */
export function useTermForm(term: AcademicTerm | undefined, doneHref: string) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const isEditing = term !== undefined;
  const [values, setValues] = React.useState<TermFormValues>(() =>
    toFormValues(term),
  );
  const [clientErrors, setClientErrors] = React.useState<TermFormErrors>({});
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();

  React.useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const setValue = (field: TermFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setClientErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  /** The message to show under a field: our own check first, then the server's. */
  const errorFor = (field: TermFormField) =>
    clientErrors[field] ?? fieldErrors[field]?.[0];

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;

    const found = validateTermForm(values, { isEditing });
    setClientErrors(found);
    if (hasErrors(found)) return;

    const { academicYear, season, ...dates } = values;
    void submit(async () => {
      if (term) {
        await updateTerm(token, term.id, dates);
      } else {
        await createTerm(token, {
          ...dates,
          academicYear: academicYear.trim(),
          season: season as Season,
        });
      }
      toast.success(term ? "Term updated." : "Term created.");
      void navigate(doneHref);
    });
  };

  return {
    values,
    setValue,
    errorFor,
    isEditing,
    isSaving,
    error,
    handleSubmit,
  };
}
