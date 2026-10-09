import type { CourseFormField, CourseFormValues } from "../validation";

/** What each section of the course form needs from the form hook. */
export interface CourseSectionProps {
  values: CourseFormValues;
  errorFor: (field: CourseFormField) => string | undefined;
  onChange: <F extends CourseFormField>(
    field: F,
    value: CourseFormValues[F],
  ) => void;
}
