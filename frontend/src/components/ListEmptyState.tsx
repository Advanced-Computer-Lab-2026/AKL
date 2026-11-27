import type { LucideIcon } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

export type EmptyStateSize = "compact" | "section" | "page";

const EMPTY_STATE_IMAGES = [
  "/jadwal-pinning-note.svg",
  "/jadwal-bored-student.svg",
  "/jadwal-walking-phone.svg",
  "/jadwal-beanbag-laptop.svg",
] as const;

interface ListEmptyStateProps {
  /** What happened and, where useful, what to do. */
  message: React.ReactNode;
  /** A few bold words above the message, where it helps. */
  title?: string;
  /** Kept for caller compatibility while artwork placeholders use SVG illustrations. */
  icon?: LucideIcon;
  /**
   * Illustration scale:
   * - "compact": small dashboard cards, popovers, and dialogs
   * - "section" (default): tables, panels, and section cards
   * - "page": whole-page / whole-tab empty states (~40% of the page)
   */
  size?: EmptyStateSize;
  /** Optional explicit artwork URL; otherwise one of the public illustrations is chosen at random. */
  imageSrc?: string;
  /** Actions, e.g. a "Clear filters" button. */
  children?: React.ReactNode;
  /** The default margin suits a ListPanel; pass "m-0" inside a padded card. */
  className?: string;
  /** Extra classes for the illustration frame. */
  placeholderClassName?: string;
}

const CONTAINER_SIZE_CLASS: Record<EmptyStateSize, string> = {
  compact: "gap-2 px-4 py-3",
  section: "gap-4 px-5 py-8",
  page: "my-auto flex-1 gap-5 px-6 py-8",
};

/** All four illustrations share a 7:5 (350x250) viewBox, so `aspect-[7/5]` prevents distortion. */
const PLACEHOLDER_SIZE_CLASS: Record<EmptyStateSize, string> = {
  compact: "aspect-[7/5] w-24 rounded-xl sm:w-28",
  section: "aspect-[7/5] w-full max-w-[17rem] rounded-2xl sm:max-w-[22rem]",
  page: "aspect-[7/5] h-[clamp(12rem,38svh,26rem)] w-auto max-w-full rounded-2xl",
};

/**
 * The app's empty state: a centered illustration (acting as a white-space
 * reducer) above the title, caption, and optional action.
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
  const [randomImage] = React.useState(
    () =>
      EMPTY_STATE_IMAGES[Math.floor(Math.random() * EMPTY_STATE_IMAGES.length)],
  );
  const resolvedImage = imageSrc ?? randomImage;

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
          "shrink-0 overflow-hidden",
          PLACEHOLDER_SIZE_CLASS[size],
          placeholderClassName,
        )}
      >
        <img
          src={resolvedImage}
          alt=""
          className="size-full object-contain"
        />
      </div>
      <div className="flex max-w-md flex-col gap-1">
        {title && <p className="font-heading text-lg font-semibold">{title}</p>}
        <p className="text-sm text-pretty text-muted-foreground">{message}</p>
      </div>
      {children}
    </div>
  );
}
