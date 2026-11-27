import type { ScheduleView } from "./types";

export type SwapSnapshot = Pick<
  ScheduleView,
  "groupNumber" | "courses" | "week" | "daysOff" | "tutorial"
> & { tutorialNumber: number | null };
export interface TutorialTarget {
  groupNumber: number;
  tutorialNumber: number;
}
export const tutorialTargetKey = (target: TutorialTarget) =>
  `${target.groupNumber}:${target.tutorialNumber}`;
export interface TutorialSwapRequest {
  id: string;
  status: "OPEN" | "COMPLETED" | "WITHDRAWN" | "EXPIRED" | "DELETED";
  current: SwapSnapshot;
  counterpart?: SwapSnapshot | null;
  desiredTutorials: number[];
  desiredTutorialAssignments?: TutorialTarget[];
  invalidationReason?: string | null;
}
export const formatSwapTargets = (request: TutorialSwapRequest) =>
  request.desiredTutorialAssignments?.length
    ? request.desiredTutorialAssignments
        .map(
          (target) =>
            `Group ${target.groupNumber} / Tutorial ${target.tutorialNumber}`,
        )
        .join(", ")
    : request.desiredTutorials.map((number) => `Tutorial ${number}`).join(", ");
export interface SwapComparison {
  id: string;
  mine: SwapSnapshot;
  theirs: SwapSnapshot;
  comparisonVersion: string;
}
export interface SwapRequestContext {
  swapDeadline: string;
  canSubmit: boolean;
  current: SwapSnapshot & Pick<ScheduleView, "tutorial">;
  eligibleTutorials: number[];
  eligibleTutorialGroups: { groupNumber: number; tutorials: number[] }[];
}
