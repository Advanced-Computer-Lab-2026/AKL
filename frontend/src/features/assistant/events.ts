export const ASSISTANT_DATA_CHANGED_EVENT = "jadwal:assistant-data-changed";

export interface AssistantDataChangedDetail {
  toolName?: string;
  action: "executed" | "confirmed" | "reverted";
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
