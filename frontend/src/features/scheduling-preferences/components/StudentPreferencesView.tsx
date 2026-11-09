import { Alert } from "@/components/Alert";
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
            <Alert variant="info">
              No term is in progress, so there are no preferences to show.
            </Alert>
          );
        }

        return preferences ? (
          <PreferenceList
            preferences={preferences}
            noteLabel="Student's note"
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {student.fullName} hasn't submitted preferences for this term. They
            can still receive a schedule.
          </p>
        );
      }}
    </ResourceContent>
  );
}
