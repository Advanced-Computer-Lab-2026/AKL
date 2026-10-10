import { SectionCard } from "@/components/SectionCard";

import type { SwapOption } from "../types";
import { DAY_LABEL, scheduleGroupLabel } from "../utils";
import { WeekGrid } from "./WeekGrid";

interface SwapOptionCardProps {
  option: SwapOption;
}

/** One schedule the student could switch to: its complete week, like their own schedule. */
export function SwapOptionCard({ option }: SwapOptionCardProps) {
  return (
    <SectionCard
      title={scheduleGroupLabel(option) ?? `Group ${option.groupNumber}`}
    >
      <WeekGrid schedule={option} />
      <p className="mt-4 text-sm text-muted-foreground">
        Days off:{" "}
        {option.daysOff.length > 0
          ? option.daysOff.map((day) => DAY_LABEL[day]).join(", ")
          : "none"}
      </p>
    </SectionCard>
  );
}
