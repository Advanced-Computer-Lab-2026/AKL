import type { ScheduleView } from "./types";

export type SwapSnapshot = Pick<
  ScheduleView,
  "groupNumber" | "courses" | "week" | "daysOff"
>;
export interface WholeScheduleSwapRequest {
  id: string;
  status: "OPEN" | "COMPLETED" | "WITHDRAWN" | "EXPIRED";
  current: SwapSnapshot;
  counterpart?: SwapSnapshot | null;
  desiredGroups: number[];
}
export interface SwapRequestContext {
  swapDeadline: string;
  canSubmit: boolean;
  current: SwapSnapshot & Pick<ScheduleView, "tutorial">;
  eligibleGroups: number[];
}
