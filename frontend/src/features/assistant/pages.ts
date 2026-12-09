import type { Role, StudentProfile } from "@/lib/auth-types";
import {
  flattenNavItems,
  getNavItems,
  NOTIFICATIONS_ROUTE,
  PROFILE_ROUTE,
} from "@/lib/navigation";

import type { AssistantPage } from "./types";

/** Every page this user can open, so No'ta only ever points to real places. */
export function assistantPages(
  role: Role,
  studentType?: StudentProfile["studentType"],
): AssistantPage[] {
  const nav = flattenNavItems(getNavItems(role, studentType)).flatMap((item) =>
    item.to ? [{ label: item.label, to: item.to }] : [],
  );
  const extraPages: AssistantPage[] =
    role === "STUDENT" && studentType === "ADVISING"
      ? [
          { label: "Advisor", to: "/student/advisor" },
          { label: "Extra Hours", to: "/student/financials/extra-hours" },
        ]
      : [];

  const combined: AssistantPage[] = [
    ...nav,
    ...extraPages,
    { label: "Notifications", to: NOTIFICATIONS_ROUTE },
    { label: "Profile", to: PROFILE_ROUTE },
  ];

  const seen = new Set<string>();
  return combined.filter((page) => {
    if (seen.has(page.to)) return false;
    seen.add(page.to);
    return true;
  });
}

/** A starter chip: its short label, and the question it asks. */
export interface Suggestion {
  label: string;
  question: string;
}

/** Longest page name that still fits as a chip, so the row never wraps or scrolls. */
const MAX_CHIP_LABEL = 14;

/** Starter chips under the bubble: help, then up to three of the user's pages with short names. */
export function suggestionsFor(pages: readonly AssistantPage[]): Suggestion[] {
  const finds = pages
    .filter((p) => p.label !== "Dashboard" && p.label.length <= MAX_CHIP_LABEL)
    .slice(0, 3)
    .map((p) => {
      const label = p.label.charAt(0) + p.label.slice(1).toLowerCase();
      return { label, question: `Find ${p.label.toLowerCase()}` };
    });
  return [{ label: "Help", question: "What can you do?" }, ...finds];
}
