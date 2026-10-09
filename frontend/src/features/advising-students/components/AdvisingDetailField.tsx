import type * as React from "react";

interface AdvisingDetailFieldProps {
  label: string;
  children: React.ReactNode;
}

/** One label/value pair; render inside a <dl>. */
export function AdvisingDetailField({
  label,
  children,
}: AdvisingDetailFieldProps) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-border py-3 last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
      <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
      <dd className="text-base break-words">{children}</dd>
    </div>
  );
}
