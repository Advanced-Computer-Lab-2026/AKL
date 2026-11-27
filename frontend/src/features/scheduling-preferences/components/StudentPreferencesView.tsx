import { CalendarOff, SlidersHorizontal } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";
import { cn } from "@/lib/utils";

import { fetchStudentPreferences, studentPreferencesPath } from "../api";
import { PreferenceList } from "./PreferenceList";

interface StudentPreferencesViewProps {
  /** Database id of the advising student */
  studentId: string;
  /** True when rendered as the full Preferences tab rather than inside a drawer. */
  fullPage?: boolean;
}

/**
 * #58: an advising student's latest scheduling preferences for the term in
 * progress, in priority order. Read-only, for advisors and coordinators.
 */
export function StudentPreferencesView({
  studentId,
  fullPage = false,
}: StudentPreferencesViewProps) {
  const { state, reload } = useApiResource(
    fetchStudentPreferences,
    studentPreferencesPath(studentId),
  );
  const emptySize = fullPage ? "page" : "section";
  const emptyClass = cn(
    "m-0",
    fullPage && "rounded-2xl border border-border bg-card",
  );

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading scheduling preferences"
    >
      {({ student, term, preferences }) => {
        if (!term) {
          return (
            <ListEmptyState
              size={emptySize}
              icon={CalendarOff}
              message="No term is in progress, so there are no preferences to show."
              className={emptyClass}
            />
          );
        }

        return preferences ? (
          <PreferenceList
            preferences={preferences}
            noteLabel="Student's note"
          />
        ) : (
          <ListEmptyState
            size={emptySize}
            icon={SlidersHorizontal}
            message={`${student.fullName} hasn't submitted preferences for this term. They can still receive a schedule.`}
            className={emptyClass}
          />
        );
      }}
    </ResourceContent>
  );
}
