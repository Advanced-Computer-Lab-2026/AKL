import type * as React from "react";

import { SectionCard } from "@/components/SectionCard";

import type { SwapOption } from "../types";
import { DAY_LABEL, scheduleGroupLabel } from "../utils";
import { WeekGrid } from "./WeekGrid";

interface SwapOptionCardProps {
  option: SwapOption;
  /** Sits at the other end of the card's title row. */
  controls?: React.ReactNode;
}

/** One schedule the student could switch to: its complete week, like their own schedule. */
export function SwapOptionCard({ option, controls }: SwapOptionCardProps) {
  return (
    <SectionCard
      title={scheduleGroupLabel(option) ?? `Group ${option.groupNumber}`}
      aside={controls}
      className="flex-1 p-4 sm:p-4"
    >
      {/* Keyed here, not on the card, so the controls keep focus. */}
      <div
        key={option.templateId}
        className="flex min-h-0 flex-1 flex-col motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      >
        <WeekGrid schedule={option} fit fullText />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Days off:{" "}
        {option.daysOff.length > 0
          ? option.daysOff.map((day) => DAY_LABEL[day]).join(", ")
          : "none"}
      </p>
    </SectionCard>
  );
}
