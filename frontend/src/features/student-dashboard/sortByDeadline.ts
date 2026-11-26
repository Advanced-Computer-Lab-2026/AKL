import type { NeedsYouItem } from "./types";

/** Soonest deadline first; items without one go last. */
export function sortByDeadline(items: NeedsYouItem[]) {
  const time = (item: NeedsYouItem) =>
    item.deadline ? Date.parse(item.deadline) : Number.MAX_SAFE_INTEGER;
  return [...items].sort((a, b) => time(a) - time(b));
}
