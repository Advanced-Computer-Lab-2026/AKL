import { CircleAlert, CircleCheck } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";

/** green: accepted; red: rejected, back to draft. */
type Tone = "green" | "red";

const TONES: Record<Tone, string> = {
  green:
    "border-[var(--jd-sage-200)] bg-[var(--jd-sage-50)] text-[var(--jd-sage-800)] dark:border-[var(--jd-sage-700)] dark:bg-[var(--jd-sage-900)] dark:text-[var(--jd-sage-100)]",
  red: "border-[var(--jd-brick-200)] bg-[var(--jd-brick-50)] text-[var(--jd-brick-800)] dark:border-[var(--jd-brick-700)] dark:bg-[var(--jd-brick-900)] dark:text-[var(--jd-brick-100)]",
};

const ICONS: Record<Tone, typeof CircleCheck> = {
  green: CircleCheck,
  red: CircleAlert,
};

/** A colored, inline note about where the plan stands. */
export function PlanNote({
  tone,
  children,
}: {
  tone: Tone;
  children: React.ReactNode;
}) {
  const Icon = ICONS[tone];
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm",
        TONES[tone],
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
