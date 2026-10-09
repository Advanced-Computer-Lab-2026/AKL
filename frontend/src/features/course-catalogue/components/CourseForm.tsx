import { Link } from "react-router";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/ui/button";

import { useCourseForm } from "../hooks/useCourseForm";
import type { CatalogueCourse } from "../types";
import { CourseIdentitySection } from "./CourseIdentitySection";
import { CourseOfferingSection } from "./CourseOfferingSection";
import { PrerequisitePicker } from "./PrerequisitePicker";

interface CourseFormProps {
  /** The course being edited; omit to create a new one. */
  course?: CatalogueCourse;
  /** Where to go after saving, and what Cancel returns to. */
  doneHref: string;
}

export function CourseForm({ course, doneHref }: CourseFormProps) {
  const form = useCourseForm(course, doneHref);
  const sectionProps = {
    values: form.values,
    errorFor: form.errorFor,
    onChange: form.setValue,
  };

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit}
      className="flex flex-col gap-6"
    >
      {course && !course.isAvailable && (
        <Alert variant="info">
          This course is deleted. Restore it from the catalogue to make it
          available again.
        </Alert>
      )}
      <CourseIdentitySection {...sectionProps} />
      <CourseOfferingSection {...sectionProps} />
      <PrerequisitePicker {...sectionProps} courseId={course?.id} />

      <div aria-live="polite">{form.error && <Alert>{form.error}</Alert>}</div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="lg" disabled={form.isSaving}>
          {form.isSaving
            ? "Saving…"
            : form.isEditing
              ? "Save changes"
              : "Create course"}
        </Button>
        <Button variant="outline" size="lg" render={<Link to={doneHref} />}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
