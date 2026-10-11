import type * as React from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";

interface PageHeaderProps {
  title: React.ReactNode;
  description?: string;
  /** Primary action for the page, shown at the right (e.g. a "New …" button). */
  action?: React.ReactNode;
  /** Shows a back link to this route above the title. */
  backHref?: string;
}

export function PageHeader({ title, description, action, backHref }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1 basis-72">
        {backHref && (
          <Link
            to={backHref}
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back
          </Link>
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
