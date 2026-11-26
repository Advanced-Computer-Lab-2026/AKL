import type * as React from "react";

interface ProfileFieldProps {
  label: string;
  children: React.ReactNode;
}

/** One label/value pair of a student record; render inside a <dl>. */
export function ProfileField({ label, children }: ProfileFieldProps) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="font-semibold break-words">{children}</dd>
    </div>
  );
}
