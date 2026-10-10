import type * as React from "react";

interface DetailTileProps {
  label: string;
  children: React.ReactNode;
}

/**
 * One label/value tile of a details card; render inside a <dl> laid out as
 * `grid gap-3 sm:grid-cols-2 lg:grid-cols-3`. The same tile on every student
 * page, whoever is looking.
 */
export function DetailTile({ label, children }: DetailTileProps) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-muted px-4 py-3">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-base break-words">{children}</dd>
    </div>
  );
}
