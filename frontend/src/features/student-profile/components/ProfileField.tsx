import type * as React from "react";

interface ProfileFieldProps {
  label: string;
  children: React.ReactNode;
}

/** One label/value pair; render inside a <dl>. */
export function ProfileField({ label, children }: ProfileFieldProps) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-border py-3 last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="text-base break-words">{children}</dd>
    </div>
  );
}
