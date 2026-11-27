import type * as React from "react";

/**
 * Classes for a row's `data-row-action` link or button, which holds a
 * RowActionLabel. The name underlines only on hover, to show the row opens.
 */
export const ROW_ACTION_CLASS =
  "-mx-1 inline-flex items-center rounded-md px-1 text-left decoration-2 underline-offset-4 transition-colors outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/60 motion-reduce:transition-none";

/** The text of a row action. */
export function RowActionLabel({ children }: { children: React.ReactNode }) {
  // One flex item, so highlighted search matches aren't spaced apart.
  return <span>{children}</span>;
}
