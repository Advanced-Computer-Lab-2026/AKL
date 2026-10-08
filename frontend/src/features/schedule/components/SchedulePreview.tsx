import { SectionCard } from "@/components/SectionCard";

import { buildPreview, type PreviewPart } from "../utils";
import { WeekGrid } from "./WeekGrid";

interface SchedulePreviewProps {
  parts: PreviewPart[];
  /** Shown instead of an empty calendar. */
  emptyText: string;
}

/** The weekly calendar of the slots chosen so far. */
export function SchedulePreview({ parts, emptyText }: SchedulePreviewProps) {
  const preview = buildPreview(parts);
  const hasSessions = Object.values(preview.week).some((s) => s.length > 0);

  return (
    <SectionCard title="Schedule">
      {!hasSessions && (
        <p className="mb-4 text-sm text-muted-foreground">{emptyText}</p>
      )}
      <WeekGrid schedule={preview} />
    </SectionCard>
  );
}
