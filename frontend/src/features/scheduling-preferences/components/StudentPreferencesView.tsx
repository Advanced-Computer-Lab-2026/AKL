import { Alert } from "@/components/Alert";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchStudentPreferences, studentPreferencesPath } from "../api";
import { formatDateTime, formatPreferenceTerm } from "../labels";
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
            <Alert variant="info" className="max-w-xl">
              No term is in progress, so there are no preferences to show.
            </Alert>
          );
        }

        return (
          <SectionCard
            title={`Preferences for ${formatPreferenceTerm(term)}`}
            className="max-w-3xl"
            aside={
              preferences && (
                <span className="text-sm text-muted-foreground">
                  Last updated {formatDateTime(preferences.updatedAt)}
                </span>
              )
            }
          >
            {preferences ? (
              <PreferenceList
                preferences={preferences}
                noteLabel="Student's note"
              />
            ) : (
              <p className="text-muted-foreground">
                {student.fullName} hasn't submitted preferences for this term.
                They can still receive a schedule.
              </p>
            )}
          </SectionCard>
        );
      }}
    </ResourceContent>
  );
}
