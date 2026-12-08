import type * as React from "react";

import { floorLabel } from "@/lib/campusRooms";

import { BUILDING_LABELS, TARGET_LABEL_ID } from "../labels";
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

/** The building names and the room's name card, laid over the canvas. */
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
      {BUILDING_LABELS.map((b) =>
        b.id === location?.building.id ? null : (
          <span
            key={b.id}
            ref={track(b.id)}
            className={`${PLACED} rounded-full border border-border bg-card px-2 py-0.5 text-xs font-semibold text-card-foreground`}
          >
            {b.label}
          </span>
        ),
      )}
      {location && (
        <div
          ref={track(TARGET_LABEL_ID)}
          className={`${PLACED} flex flex-col items-center rounded-control bg-primary px-3 py-1 text-center text-primary-foreground`}
        >
          <span className="text-sm font-semibold tabular-nums">
            {location.code.code}
          </span>
          <span className="text-xs">
            {location.floor === null
              ? `Lecture hall · ${location.building.name}`
              : `${location.building.name} · ${floorLabel(location.floor)}`}
          </span>
        </div>
      )}
    </div>
  );
}
