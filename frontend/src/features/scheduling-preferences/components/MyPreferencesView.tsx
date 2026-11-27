import { CalendarOff, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";

import { ListEmptyState } from "@/components/ListEmptyState";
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
  const handleSaved = () => {
    toast.success("Your preferences were saved.");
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
            <ListEmptyState
              size="page"
              icon={CalendarOff}
              message="No term is in progress, so there are no preferences to submit yet."
              className="m-0 rounded-2xl border border-border bg-card"
            />
          );
        }

        const deadline = formatDateTime(term.advisingDeadline);

        return (
          <SectionCard
            title={`Preferences for ${formatPreferenceTerm(term)}`}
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

            {isOpen ? (
              <OpenPreferences
                preferences={preferences}
                onSaved={handleSaved}
              />
            ) : preferences ? (
              <PreferenceList preferences={preferences} noteLabel="Your note" />
            ) : (
              <ListEmptyState
                icon={SlidersHorizontal}
                message="You didn't submit preferences before the deadline. You'll still receive a schedule."
                className="m-0"
              />
            )}
          </SectionCard>
        );
      }}
    </ResourceContent>
  );
}
