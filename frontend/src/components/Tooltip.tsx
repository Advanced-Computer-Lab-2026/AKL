import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type * as React from "react";

interface TooltipProps {
  /** What to say on hover or keyboard focus. With no content, nothing is shown. */
  content: React.ReactNode;
  /** The wrapped control. It is wrapped in a span, so it also works when disabled. */
  children: React.ReactNode;
  className?: string;
}

/** Small hover/focus tip using the popover theme tokens. */
export function Tooltip({ content, children, className }: TooltipProps) {
  if (!content) return <span className={className}>{children}</span>;

  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={<span className={className} />}>
        {children}
      </BaseTooltip.Trigger>
      <BaseTooltip.Portal>
        <BaseTooltip.Positioner side="bottom" sideOffset={8}>
          <BaseTooltip.Popup className="z-50 max-w-72 rounded-lg border border-border bg-popover px-3 py-2 text-sm text-popover-foreground transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none print:hidden">
            {content}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
