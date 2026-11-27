/**
 * Router state a dashboard link carries. The page it opens then shows
 * "Back to dashboard" in its header instead of its usual back link.
 */
export const FROM_DASHBOARD = { fromDashboard: true } as const;

/** Whether this location state says the page was opened from a dashboard. */
export function isFromDashboard(state: unknown): boolean {
  return (
    typeof state === "object" &&
    state !== null &&
    "fromDashboard" in state &&
    state.fromDashboard === true
  );
}
