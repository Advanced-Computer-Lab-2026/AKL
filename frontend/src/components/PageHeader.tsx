import type * as React from "react";
import { BackLink } from "@/components/BackLink";

interface PageHeaderProps {
  title: React.ReactNode;
  description?: string;
  /** Primary action for the page, shown at the right (e.g. a "New …" button). */
  action?: React.ReactNode;
  /** Shows a back link to this route above the title. */
  backHref?: string;
  /** Shows a back button above the title that runs this instead, e.g. going back in history. */
  onBack?: () => void;
  /** The back link's text; "Back" by default. */
  backLabel?: string;
}

export function PageHeader({
  title,
  description,
  action,
  backHref,
  onBack,
  backLabel,
}: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1 basis-72">
        {(backHref || onBack) && (
          <div className="mb-2">
            <BackLink to={backHref} onClick={onBack}>
              {backLabel}
            </BackLink>
          </div>
        )}
        <h1 className="font-heading text-3xl font-semibold">{title}</h1>
        {description && (
          <p className="mt-1 text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </header>
  );
}
