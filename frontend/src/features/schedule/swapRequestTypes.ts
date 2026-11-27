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
  status: "OPEN" | "COMPLETED" | "WITHDRAWN" | "EXPIRED";
  current: SwapSnapshot;
  counterpart?: SwapSnapshot | null;
  desiredTutorials: number[];
  desiredTutorialAssignments?: TutorialTarget[];
  invalidationReason?: string | null;
}
/** The tutorials a request would accept, gathered by group: Group 2 with tutorials 1, 2 and 3. */
export const groupSwapTargets = (request: TutorialSwapRequest) => {
  const byGroup = new Map<number, number[]>();
  for (const {
    groupNumber,
    tutorialNumber,
  } of request.desiredTutorialAssignments ?? []) {
    byGroup.set(groupNumber, [
      ...(byGroup.get(groupNumber) ?? []),
      tutorialNumber,
    ]);
  }
  return [...byGroup]
    .sort(([a], [b]) => a - b)
    .map(([groupNumber, tutorials]) => ({
      groupNumber,
      tutorials: tutorials.sort((a, b) => a - b),
    }));
};
/** "Group 2 · Tutorials 1, 2, 3 and Group 3 · Tutorial 4". */
export const formatSwapGroup = (group: {
  groupNumber: number;
  tutorials: number[];
}) =>
  `Group ${group.groupNumber} · Tutorial${group.tutorials.length === 1 ? "" : "s"} ${group.tutorials.join(", ")}`;
export const formatSwapTargets = (request: TutorialSwapRequest) =>
  request.desiredTutorialAssignments?.length
    ? groupSwapTargets(request).map(formatSwapGroup).join(" and ")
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
