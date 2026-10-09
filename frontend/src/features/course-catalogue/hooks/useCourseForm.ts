import * as React from "react";
import { useNavigate } from "react-router";

import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { createCourse, updateCourse } from "../api";
import type { CatalogueCourse } from "../types";
import {
  hasErrors,
  toCourseInput,
  toFormValues,
  validateCourseForm,
  type CourseFormErrors,
  type CourseFormField,
  type CourseFormValues,
} from "../validation";

/**
 * State and submit logic of the course form. `course` is the course being
 * edited; leave it out to create a new one. On success it navigates to `doneHref`.
 */
export function useCourseForm(
  course: CatalogueCourse | undefined,
  doneHref: string,
) {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = React.useState<CourseFormValues>(() =>
    toFormValues(course),
  );
  const [clientErrors, setClientErrors] = React.useState<CourseFormErrors>({});
  const { isSaving, error, fieldErrors, submit } = useFormSubmit();

  const setValue = <F extends CourseFormField>(
    field: F,
    value: CourseFormValues[F],
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setClientErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  /** The message to show under a field: our own check first, then the server's. */
  const errorFor = (field: CourseFormField) =>
    clientErrors[field] ?? fieldErrors[field]?.[0];

  const handleSubmit = (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;

    const found = validateCourseForm(values);
    setClientErrors(found);
    if (hasErrors(found)) return;

    const body = toCourseInput(values);
    void submit(async () => {
      if (course) {
        await updateCourse(token, course.id, body);
      } else {
        await createCourse(token, body);
      }
      void navigate(doneHref);
    });
  };

  return {
    values,
    setValue,
    errorFor,
    isEditing: course !== undefined,
    isSaving,
    error,
    handleSubmit,
  };
}
