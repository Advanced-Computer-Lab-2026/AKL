import { CalendarOff, SlidersHorizontal } from "lucide-react";
import { ListEmptyState } from "@/components/ListEmptyState";
import { ResourceContent } from "@/components/ResourceContent";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchStudentPreferences, studentPreferencesPath } from "../api";
import { PreferenceList } from "./PreferenceList";

interface StudentPreferencesViewProps {
  /** Database id of the advising student */
  studentId: string;
}

/**
 * #58: an advising student's latest scheduling preferences for the term in
 * progress, in priority order. Read-only, for advisors and coordinators.
 */
export function StudentPreferencesView({
  studentId,
}: StudentPreferencesViewProps) {
  const { state, reload } = useApiResource(
    fetchStudentPreferences,
    studentPreferencesPath(studentId),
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
              icon={CalendarOff}
              message="No term is in progress, so there are no preferences to show."
              className="m-0"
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
            icon={SlidersHorizontal}
            message={`${student.fullName} hasn't submitted preferences for this term. They can still receive a schedule.`}
            className="m-0"
          />
        );
      }}
    </ResourceContent>
  );
}
