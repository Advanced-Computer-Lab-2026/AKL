import * as React from "react";

import { useAuth } from "@/hooks/useAuth";
import { useFormSubmit } from "@/hooks/useFormSubmit";

import { deleteCourse, restoreCourse } from "../api";
import type { CatalogueCourse } from "../types";

/**
 * What the admin can do to a course from the list: open its details, delete
 * it (after a confirmation) or restore it. `onChanged` reloads the list.
 */
export function useCourseActions(onChanged: () => void) {
  const { token } = useAuth();
  const [viewing, setViewing] = React.useState<CatalogueCourse | null>(null);
  const [deleting, setDeleting] = React.useState<CatalogueCourse | null>(null);
  const [restoreError, setRestoreError] = React.useState<string | null>(null);
  const { isSaving, error, submit, reset } = useFormSubmit();

  const askToDelete = (course: CatalogueCourse) => {
    reset();
    setDeleting(course);
  };

  const confirmDelete = () => {
    if (!token || !deleting) return;
    const course = deleting;
    void submit(async () => {
      await deleteCourse(token, course.id);
      setDeleting(null);
      onChanged();
    });
  };

  const restore = async (course: CatalogueCourse) => {
    if (!token) return;
    setRestoreError(null);
    try {
      await restoreCourse(token, course.id);
      onChanged();
    } catch (caught) {
      setRestoreError(
        caught instanceof Error
          ? caught.message
          : "Could not restore the course.",
      );
    }
  };

  return {
    viewing,
    setViewing,
    deleting,
    askToDelete,
    cancelDelete: () => setDeleting(null),
    isDeleting: isSaving,
    deleteError: error,
    confirmDelete,
    restore,
    restoreError,
  };
}
