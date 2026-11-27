import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type * as React from "react";

import { Button } from "@/components/ui/button";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The dialog's accessible name, shown as its heading. */
  title: React.ReactNode;
  /** Short line above the title (e.g. a course code). */
  overline?: React.ReactNode;
  /** Short line under the title; also the dialog's description. */
  subtitle?: React.ReactNode;
  /** Where focus goes when the dialog closes, usually the control that opened it. */
  returnFocusTo?: React.RefObject<HTMLElement | null>;
  /** Wide enough for a full-size table or calendar. */
  wide?: boolean;
  /** Two full timetables, using the same grid as My Schedule. */
  extraWide?: boolean;
  /** Fit responsive content to the viewport without an inner scroll area. */
  fitViewport?: boolean;
  /** Room for two columns of details side by side. */
  medium?: boolean;
  /** Less space above, below and between the lines, for short dialogs. */
  compact?: boolean;
  /** Actions anchored below the scrolling content. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Centered modal card on top of base-ui's Dialog: traps focus, closes on
 * Escape and backdrop click, locks page scroll, and returns focus on close.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  overline,
  subtitle,
  returnFocusTo,
  wide,
  extraWide,
  fitViewport,
  medium,
  compact,
  footer,
  children,
}: DialogProps) {
  const maxWidth = extraWide
    ? "max-w-[110rem]"
    : wide
      ? "max-w-6xl"
      : medium
        ? "max-w-[58rem]"
        : "max-w-md";
  return (
    <BaseDialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop className="fixed inset-0 z-40 bg-foreground/40 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0 motion-reduce:transition-none" />
        <BaseDialog.Popup
          finalFocus={returnFocusTo}
          className={`fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] ${fitViewport ? "h-[calc(100svh-2rem)]" : ""} ${maxWidth} -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground outline-none transition-[opacity,scale] duration-200 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 motion-reduce:transition-none`}
        >
          <header
            className={`shrink-0 border-b border-border pr-14 pl-6 ${compact ? "py-3" : "py-5"}`}
          >
            {overline && (
              <p className="text-sm font-semibold tracking-wide text-muted-foreground">
                {overline}
              </p>
            )}
            <BaseDialog.Title className="mt-0.5 font-heading text-2xl leading-tight font-semibold text-balance">
              {title}
            </BaseDialog.Title>
            {subtitle && (
              <BaseDialog.Description
                className={`text-sm text-muted-foreground ${compact ? "" : "mt-1"}`}
              >
                {subtitle}
              </BaseDialog.Description>
            )}
          </header>

          <div
            className={`min-h-0 ${fitViewport ? "flex flex-1 flex-col overflow-hidden" : "overflow-y-auto"} px-6 ${compact ? "py-3" : "py-5"}`}
          >
            {children}
          </div>
          {footer && (
            <footer className="shrink-0 border-t border-border px-6 py-4">
              {footer}
            </footer>
          )}

          <BaseDialog.Close
            render={
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label="Close"
                className="absolute top-3.5 right-3.5"
              />
            }
          >
            <X />
          </BaseDialog.Close>
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
