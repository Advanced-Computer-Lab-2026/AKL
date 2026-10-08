import type * as React from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Primary action for the page, shown at the right (e.g. a "New …" button). */
  action?: React.ReactNode;
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-heading text-3xl font-semibold">{title}</h1>
        {description && (
          <p className="mt-1 text-muted-foreground">{description}</p>
        )}
      </div>
      {action}
    </header>
  );
}
