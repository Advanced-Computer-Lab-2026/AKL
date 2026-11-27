import type * as React from "react";
import { useLocation } from "react-router";

import { BackLink } from "@/components/BackLink";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_HOME } from "@/lib/auth-types";
import { isFromDashboard } from "@/lib/dashboardOrigin";

interface PageHeaderProps {
  title: React.ReactNode;
  description?: string;
  /** Primary action for the page, shown at the right (e.g. a "New …" button). */
  action?: React.ReactNode;
  /** Shown in the middle, level with the title (e.g. what the page is editing). */
  center?: React.ReactNode;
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
  center,
  backHref,
  onBack,
  backLabel,
}: PageHeaderProps) {
  const { user } = useAuth();
  const location = useLocation();
  // A page opened from a dashboard goes back to it, whatever its usual back is.
  if (user && isFromDashboard(location.state)) {
    backHref = ROLE_HOME[user.role];
    onBack = undefined;
    backLabel = "Back to dashboard";
  }
  if (center) {
    return (
      <header className="grid gap-x-6 gap-y-3 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] xl:items-end">
        <div className="min-w-0">
          {(backHref || onBack) && (
            <div className="mb-2">
              <BackLink to={backHref} onClick={onBack}>
                {backLabel}
              </BackLink>
            </div>
          )}
          <h1
            data-page-title
            className="w-fit max-w-full font-heading text-3xl font-semibold xl:whitespace-nowrap"
          >
            {title}
          </h1>
          {description && (
            <p className="mt-1 text-muted-foreground">{description}</p>
          )}
        </div>
        <div className="xl:text-center">{center}</div>
        <div className="xl:justify-self-end">{action}</div>
      </header>
    );
  }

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
        <h1
          data-page-title
          className="w-fit max-w-full font-heading text-3xl font-semibold"
        >
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </header>
  );
}
