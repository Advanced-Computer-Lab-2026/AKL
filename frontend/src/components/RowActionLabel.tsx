import { ChevronRight } from "lucide-react";
import type * as React from "react";

/**
 * Classes for a row's `data-row-action` link or button, which holds a
 * RowActionLabel. The underline and arrow show that the row opens.
 */
export const ROW_ACTION_CLASS =
  "group/row-action -mx-1 inline-flex items-center gap-1 rounded-md px-1 text-left underline decoration-border decoration-2 underline-offset-4 transition-colors outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none";

/** The text of a row action, followed by its arrow. */
export function RowActionLabel({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* One flex item, so highlighted search matches aren't spaced apart. */}
      <span>{children}</span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground transition-transform group-hover/row-action:translate-x-0.5 group-hover/row-action:text-foreground motion-reduce:transition-none"
      />
    </>
  );
}
