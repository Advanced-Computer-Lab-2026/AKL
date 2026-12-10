export const ASSISTANT_DATA_CHANGED_EVENT = "jadwal:assistant-data-changed";
export const ASSISTANT_APPLY_FILTERS_EVENT = "jadwal:assistant-apply-filters";

export interface AssistantDataChangedDetail {
  toolName?: string;
  action: "executed" | "confirmed" | "reverted";
}

export interface AssistantApplyFiltersDetail {
  pathname: string;
  search?: string;
  filters?: Record<string, string | boolean | string[]>;
  clear?: boolean;
}

/**
 * Notifies open pages, `useApiResource` hooks, and notification menus to refetch
 * live data after a backend assistant tool mutation or revert.
 */
export function dispatchAssistantDataChanged(
  detail: AssistantDataChangedDetail,
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<AssistantDataChangedDetail>(ASSISTANT_DATA_CHANGED_EVENT, {
      detail,
    }),
  );
  window.dispatchEvent(new Event("notifications:changed"));
}

/**
 * Notifies local-state filter pages (such as Course Catalogue, Academic Terms,
 * Exit Exams, Removal Requests, Schedule Templates, and Schedule History) when
 * No'ta applies or clears filters.
 */
export function dispatchAssistantApplyFilters(
  detail: AssistantApplyFiltersDetail,
): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<AssistantApplyFiltersDetail>(
      ASSISTANT_APPLY_FILTERS_EVENT,
      { detail },
    ),
  );
}
