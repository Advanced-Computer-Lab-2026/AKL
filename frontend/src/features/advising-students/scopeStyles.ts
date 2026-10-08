import type { AdvisingScope } from "./api";

/**
 * Each view has its own colour, used on its tab and on the list it opens:
 * "My students" uses the primary colour, "Other students" uses sage.
 */
export const SCOPE_STYLES: Record<
  AdvisingScope,
  { label: string; active: string; dot: string; bar: string }
> = {
  mine: {
    label: "My students",
    active: "border-primary bg-primary text-primary-foreground",
    dot: "bg-primary",
    bar: "bg-primary",
  },
  others: {
    label: "Other students",
    active: "border-course-1 bg-course-1 text-course-1-foreground",
    dot: "bg-course-1",
    bar: "bg-course-1",
  },
};
