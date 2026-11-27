import { RefreshCw } from "lucide-react";
import type * as React from "react";

import { Button } from "@/components/ui/button";

interface RefreshButtonProps extends Omit<
  React.ComponentProps<typeof Button>,
  "variant" | "size" | "children"
> {
  /** What is refreshed, for screen readers: "Refresh requests". The button shows "Refresh". */
  label?: string;
}

/** The one Refresh button: an outlined small button with the refresh icon. */
export function RefreshButton({
  label = "Refresh",
  ...buttonProps
}: RefreshButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={label === "Refresh" ? undefined : label}
      {...buttonProps}
    >
      <RefreshCw aria-hidden="true" />
      Refresh
    </Button>
  );
}
