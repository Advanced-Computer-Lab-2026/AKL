/**
 * The two buttons beside a list's search box (the filter button and any quick
 * filter such as "My students"). They are sage green (the palette's course
 * colour), so they stand out from the page, with the primary colour when a
 * quick filter is switched on. The height matches the search box.
 */
export const ACTION_BUTTON_CLASS =
  "inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl px-4 text-base font-semibold whitespace-nowrap transition-[filter] outline-none focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none";

export const ACTION_BUTTON_IDLE_CLASS =
  "bg-course-1 text-course-1-foreground hover:brightness-95";

export const ACTION_BUTTON_ON_CLASS = "bg-primary text-primary-foreground";
