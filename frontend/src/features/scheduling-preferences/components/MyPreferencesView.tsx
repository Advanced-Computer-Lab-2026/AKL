import { CircleCheck } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/Alert";
import { ResourceContent } from "@/components/ResourceContent";
import { SectionCard } from "@/components/SectionCard";
import { useApiResource } from "@/hooks/useApiResource";

import { fetchMyPreferences, fetchPreferenceCourses } from "../api";
import { formatDateTime, formatPreferenceTerm } from "../labels";
import type { MyPreferences } from "../types";
import { PreferenceList } from "./PreferenceList";
import { PreferencesForm } from "./PreferencesForm";

/** The form, once the courses for "preferred group" have loaded. */
function OpenPreferences({
  preferences,
  onSaved,
}: {
  preferences: MyPreferences["preferences"];
  onSaved: () => void;
}) {
  const { state, reload } = useApiResource(fetchPreferenceCourses);

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading courses"
    >
      {(courses) => (
        // A new saved version resets the form to what the server stored.
        <PreferencesForm
          key={preferences?.updatedAt ?? "none"}
          saved={preferences}
          courses={courses}
          onSaved={onSaved}
        />
      )}
    </ResourceContent>
  );
}

/** #57: an advising student's own scheduling preferences for this term. */
export function MyPreferencesView() {
  const { state, reload } = useApiResource(fetchMyPreferences);
  const [justSaved, setJustSaved] = React.useState(false);

  const handleSaved = () => {
    setJustSaved(true);
    reload();
  };

  return (
    <ResourceContent
      state={state}
      onRetry={reload}
      loadingLabel="Loading your preferences"
    >
      {({ term, isOpen, preferences }) => {
        if (!term) {
          return (
            <Alert variant="info" className="max-w-xl">
              No term is in progress, so there are no preferences to submit yet.
            </Alert>
          );
        }

        const deadline = formatDateTime(term.advisingDeadline);

        return (
          <SectionCard
            title={`Preferences for ${formatPreferenceTerm(term)}`}
            className="max-w-4xl"
            aside={
              preferences && (
                <span className="text-sm text-muted-foreground">
                  Last saved {formatDateTime(preferences.updatedAt)}
                </span>
              )
            }
          >
            <p className="mb-4 text-base">
              {isOpen
                ? `You can submit or change them until ${deadline}.`
                : `The advising deadline passed on ${deadline}, so they can't be changed.`}
            </p>

            <div aria-live="polite">
              {justSaved && (
                <p className="mb-4 flex items-center gap-2 rounded-lg bg-secondary px-3 py-2.5 text-sm text-secondary-foreground">
                  <CircleCheck aria-hidden="true" className="size-4" />
                  Your preferences were saved.
                </p>
              )}
            </div>

            {isOpen ? (
              <OpenPreferences
                preferences={preferences}
                onSaved={handleSaved}
              />
            ) : preferences ? (
              <PreferenceList preferences={preferences} noteLabel="Your note" />
            ) : (
              <p className="text-muted-foreground">
                You didn't submit preferences before the deadline. You'll still
                receive a schedule.
              </p>
            )}
          </SectionCard>
        );
      }}
    </ResourceContent>
  );
}
