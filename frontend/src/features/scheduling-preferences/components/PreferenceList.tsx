import { ListEmptyState } from "@/components/ListEmptyState";
import { SlidersHorizontal } from "lucide-react";
import { KIND_LABEL, describePreference, formatDateTime } from "../labels";
import type { SubmittedPreferences } from "../types";

interface PreferenceListProps {
  preferences: SubmittedPreferences;
  /** Heading above the note, e.g. "Student's note" or "Your note". */
  noteLabel: string;
}

/** Submitted preferences, read-only, in priority order. */
export function PreferenceList({
  preferences,
  noteLabel,
}: PreferenceListProps) {
  const { items, note, updatedAt } = preferences;

  return (
    <div className="flex flex-col gap-5">
      {items.length === 0 ? (
        <ListEmptyState
          icon={SlidersHorizontal}
          message="Submitted with no preferences listed."
          className="m-0"
        />
      ) : (
        <ol
          className="grid gap-2 sm:grid-cols-2"
          aria-label="Preferences by priority"
        >
          {items.map((item) => (
            <li
              key={item.priority}
              className="flex items-start gap-3 rounded-xl bg-muted px-4 py-3"
            >
              <span
                aria-label={`Priority ${item.priority}`}
                className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
              >
                {item.priority}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {KIND_LABEL[item.kind]}
                </span>
                <span className="block">{describePreference(item)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div>
        <div className="flex items-center justify-between gap-3">
          {note ? (
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {noteLabel}
            </h3>
          ) : (
            <span />
          )}
          <p className="text-sm text-muted-foreground">
            Last updated {formatDateTime(updatedAt)}
          </p>
        </div>
        {note && <p className="mt-1 whitespace-pre-line">{note}</p>}
      </div>
    </div>
  );
}
