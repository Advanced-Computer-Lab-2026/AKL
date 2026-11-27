import type { LucideIcon } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

export type EmptyStateSize = "compact" | "section" | "page";

interface ListEmptyStateProps {
  /** What happened and, where useful, what to do. */
  message: React.ReactNode;
  /** A few bold words above the message, where it helps. */
  title?: string;
  /** Kept for caller compatibility while artwork placeholders remain empty. */
  icon?: LucideIcon;
  /**
   * Placeholder scale:
   * - "compact": small dashboard cards, popovers, and dialogs
   * - "section" (default): tables, panels, and section cards
   * - "page": whole-page / whole-tab empty states (~40% of the page)
   */
  size?: EmptyStateSize;
  /** Optional artwork URL once illustrations are added. */
  imageSrc?: string;
  /** Actions, e.g. a "Clear filters" button. */
  children?: React.ReactNode;
  /** The default margin suits a ListPanel; pass "m-0" inside a padded card. */
  className?: string;
  /** Extra classes for the empty image placeholder frame. */
  placeholderClassName?: string;
}

const CONTAINER_SIZE_CLASS: Record<EmptyStateSize, string> = {
  compact: "gap-2.5 px-4 py-4",
  section: "gap-4 px-5 py-8",
  page: "my-auto flex-1 gap-5 px-6 py-8",
};

const PLACEHOLDER_SIZE_CLASS: Record<EmptyStateSize, string> = {
  compact: "h-14 w-28 rounded-xl sm:h-16 sm:w-32",
  section: "h-36 w-full max-w-[16rem] rounded-2xl sm:h-44 sm:max-w-[21rem]",
  page: "h-[clamp(13rem,38svh,26rem)] w-full max-w-3xl rounded-2xl sm:w-[65%]",
};

/**
 * The app's empty state: a centered empty image placeholder (acting as a
 * white-space reducer) above the title, caption, and optional action.
 */
export function ListEmptyState({
  message,
  title,
  size = "section",
  imageSrc,
  children,
  className,
  placeholderClassName,
}: ListEmptyStateProps) {
  return (
    <div
      className={cn(
        "mx-5 mb-5 flex flex-col items-center justify-center text-center",
        CONTAINER_SIZE_CLASS[size],
        className,
      )}
    >
      <div
        aria-hidden="true"
        data-empty-image-placeholder=""
        className={cn(
          "shrink-0 overflow-hidden border-2 border-dashed border-border/80 bg-muted/30",
          PLACEHOLDER_SIZE_CLASS[size],
          placeholderClassName,
        )}
      >
        {imageSrc ? (
          <img src={imageSrc} alt="" className="size-full object-contain" />
        ) : null}
      </div>
      <div className="flex max-w-md flex-col gap-1">
        {title && <p className="font-heading text-lg font-semibold">{title}</p>}
        <p className="text-sm text-pretty text-muted-foreground">{message}</p>
      </div>
      {children}
    </div>
  );
}
