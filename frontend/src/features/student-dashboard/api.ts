import { formatSwapTargets } from "@/features/schedule/swapRequestTypes";
import { fetchMyExtraHours, formatEgp } from "@/features/extra-hours";
import {
  fetchMySchedule,
  type SlotChangeRequestList,
  type TutorialSwapRequest,
} from "@/features/schedule";
import { fetchMyPreferences } from "@/features/scheduling-preferences";
import { ApiError, apiRequest } from "@/lib/api";
import {
  MY_EXTRA_HOURS_PATH,
  MY_PREFERENCES_PATH,
  MY_SWITCH_GROUPS_PATH,
} from "@/lib/routes";

import { sortByDeadline } from "./sortByDeadline";
import type { NeedsYouItem, TermDates } from "./types";

const SCHEDULE_PATH = "/student/schedule";

export function fetchMyTerm(token: string) {
  return apiRequest<TermDates | null>("/students/me/term", { token });
}

/** "No schedule yet" is an answer; every other failure is still an error. */
async function fetchScheduleIfAny(token: string) {
  try {
    return await fetchMySchedule(token);
  } catch (error) {
    if (error instanceof ApiError && error.code === "SCHEDULE_NOT_FOUND") {
      return null;
    }
    throw error;
  }
}

export async function fetchNormalNeeds(token: string) {
  const [term, schedule, history, matches] = await Promise.all([
    fetchMyTerm(token),
    fetchScheduleIfAny(token),
    apiRequest<TutorialSwapRequest[]>("/schedules/me/swap-requests", {
      token,
    }),
    apiRequest<TutorialSwapRequest[]>("/schedules/me/swap-requests/open", {
      token,
    }),
  ]);
  const deadline = term?.swapDeadline;
  const items: NeedsYouItem[] = [];

  if (!schedule || schedule.courses.length === 0) {
    items.push({
      id: "no-schedule",
      title: "Awaiting group schedule assignment",
      detail: "Your coordinator assigns your group",
      href: SCHEDULE_PATH,
    });
  }
  for (const request of history.filter((r) => r.status === "OPEN")) {
    items.push({
      id: `own-${request.id}`,
      title: "Your swap request is open",
      detail: `Group ${request.current.groupNumber} / Tutorial ${request.current.tutorialNumber} ? ${formatSwapTargets(request)}`,
      href: MY_SWITCH_GROUPS_PATH,
      deadline,
    });
  }
  for (const request of matches) {
    items.push({
      id: `match-${request.id}`,
      title: `Swap match: tutorial ${request.current.tutorialNumber}`,
      detail: "Matches your registered courses",
      href: MY_SWITCH_GROUPS_PATH,
      deadline,
    });
  }
  return { items: sortByDeadline(items), swapDeadline: deadline ?? null };
}

export async function fetchAdvisingNeeds(token: string) {
  const [preferences, schedule, changes, extraHours] = await Promise.all([
    fetchMyPreferences(token),
    fetchScheduleIfAny(token),
    apiRequest<SlotChangeRequestList>("/schedules/me/change-requests", {
      token,
    }),
    fetchMyExtraHours(token),
  ]);
  const deadline = preferences.term?.advisingDeadline;
  const hasPreferences = Boolean(preferences.preferences?.items.length);
  const items: NeedsYouItem[] = [];

  if (preferences.isOpen && !hasPreferences) {
    items.push({
      id: "preferences",
      title: "Submit your scheduling preferences",
      detail: "Your advisor uses them to build your schedule",
      href: MY_PREFERENCES_PATH,
      deadline,
    });
  }
  if (schedule?.canRequestSlotChange) {
    items.push({
      id: "review",
      title: "Review your advisor's schedule",
      detail: "Request a slot change if something doesn't work",
      href: SCHEDULE_PATH,
      deadline,
    });
  }
  for (const request of changes.requests) {
    if (request.status !== "PENDING") continue;
    items.push({
      id: request._id,
      title: `Slot change pending: ${request.course?.code ?? "course"}`,
      detail: `${request.componentType.toLowerCase()}, waiting for a decision`,
      href: SCHEDULE_PATH,
    });
  }
  for (const { request, settlement } of extraHours) {
    const isSettled =
      settlement?.status === "PAID" || settlement?.status === "DEFERRED";
    if (request.decision !== "APPROVED" || isSettled) continue;
    items.push({
      id: request._id,
      title: `Pay or defer ${request.requestedHours} extra credit hours`,
      detail: formatEgp(request.amountCents),
      href: MY_EXTRA_HOURS_PATH,
    });
  }

  return {
    items: sortByDeadline(items),
    preferencesDone: hasPreferences || !preferences.isOpen,
  };
}
