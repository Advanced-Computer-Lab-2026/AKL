import { Dumbbell, Landmark, Mosque } from "lucide-react";
import type * as React from "react";

import { cn } from "@/lib/utils";

import { describeLocation } from "../campusData";
import {
  isCoveredBy,
  MAP_LABELS,
  TARGET_LABEL_ID,
  type MapLabel,
} from "../labels";
import type { RoomLocation } from "../types";

interface MapLabelsProps {
  location: RoomLocation | null;
  /** Filled with each label's element, for LabelProjector to move. */
  elements: React.RefObject<Map<string, HTMLElement>>;
}

/*
 * Labels are placed in screen pixels from the canvas's top-left corner, so they
 * use left-0 rather than start-0 on purpose: the 3D scene never mirrors.
 * They start hidden until the first frame puts them in place.
 */
const PLACED = "invisible absolute top-0 left-0 whitespace-nowrap";

/** Lifts a building's second and third place labels above the first. */
const STACK_OFFSET = ["", "-mt-6", "-mt-12"];

const PLACE_ICON = {
  gym: Dumbbell,
  prayer: Mosque,
  office: Landmark,
} as const;

/** How each kind of label looks: buildings as plain names, gates as tags, places in sage. */
function labelClass(label: MapLabel) {
  switch (label.kind) {
    case "building":
      return "rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold text-card-foreground";
    case "gate":
      return cn(
        "rounded-control border border-border px-1.5 py-0.5 text-[11px] font-semibold",
        label.closed
          ? "bg-muted text-muted-foreground"
          : "bg-secondary text-secondary-foreground",
      );
    case "place":
      return cn(
        "flex items-center gap-1 rounded-full bg-course-1 px-2 py-0.5 text-xs font-semibold text-course-1-foreground",
        STACK_OFFSET[Math.min(label.stack, STACK_OFFSET.length - 1)],
      );
  }
}

/** The map's names and the found room's card, laid over the canvas. */
export function MapLabels({ location, elements }: MapLabelsProps) {
  function track(id: string) {
    return (element: HTMLElement | null) => {
      if (element) elements.current.set(id, element);
      else elements.current.delete(id);
    };
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {MAP_LABELS.map((label) => {
        if (isCoveredBy(label, location)) return null;
        const Icon =
          label.kind === "place" ? PLACE_ICON[label.placeKind] : null;
        return (
          <span
            key={label.id}
            ref={track(label.id)}
            className={cn(PLACED, labelClass(label))}
          >
            {Icon && <Icon className="size-3" />}
            {label.text}
            {label.kind === "gate" && label.closed && " · Closed"}
          </span>
        );
      })}
      {location && (
        <div
          ref={track(TARGET_LABEL_ID)}
          className={cn(
            PLACED,
            "flex flex-col items-center rounded-control bg-primary px-3 py-1 text-center text-primary-foreground",
          )}
        >
          <span className="text-sm font-semibold tabular-nums">
            {location.title}
          </span>
          <span className="text-xs">{describeLocation(location)}</span>
          {location.approximate && (
            <span className="text-xs font-semibold">Likely around here</span>
          )}
        </div>
      )}
    </div>
  );
}
