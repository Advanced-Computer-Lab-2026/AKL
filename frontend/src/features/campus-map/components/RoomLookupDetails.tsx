import type * as React from "react";

import { Button } from "@/components/ui/button";
import { floorLabel } from "@/lib/campusRooms";

import type { RoomLocation, RoomLookup } from "../types";

interface RoomLookupDetailsProps {
  lookup: RoomLookup;
  onShowCampus: () => void;
}

/** What the map knows about the room asked for, in words, set straight on the page. */
export function RoomLookupDetails({
  lookup,
  onShowCampus,
}: RoomLookupDetailsProps) {
  if (lookup.status === "found") {
    return <FoundRoom location={lookup.location} onShowCampus={onShowCampus} />;
  }

  return (
    <DetailsSection
      title={lookup.status === "empty" ? "Find a room" : lookup.query}
    >
      <p className="text-muted-foreground">
        {lookup.status === "empty" && (
          <>
            Type a room code such as <strong>C7.301</strong> (building C7, 3rd
            floor) or a lecture hall such as <strong>H12</strong>. Rooms in your
            schedule link here too.
          </>
        )}
        {lookup.status === "unreadable" &&
          "The map finds rooms by their code, like C7.301 or H12. Rooms named in words, like labs, aren't on it yet."}
        {lookup.status === "unknown" &&
          (lookup.code.kind === "hall"
            ? `Lecture hall ${lookup.code.hall} isn't on the map.`
            : `There's no building ${lookup.code.building} on the map. Check the room code.`)}
      </p>
    </DetailsSection>
  );
}

interface DetailsSectionProps {
  title: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}

/** A heading and its text under a thin rule: no card around it. */
function DetailsSection({ title, action, children }: DetailsSectionProps) {
  return (
    <section
      aria-live="polite"
      className="flex flex-col gap-3 border-t border-border pt-6"
    >
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-semibold tabular-nums">
          {title}
        </h2>
        {action}
      </header>
      {children}
    </section>
  );
}

interface FoundRoomProps {
  location: RoomLocation;
  onShowCampus: () => void;
}

function FoundRoom({ location, onShowCampus }: FoundRoomProps) {
  const { code, building, floor, nearestGate } = location;
  const beyondTop = floor !== null && floor >= Math.max(building.levels, 1);
  const rows = [
    {
      label: "Building",
      value:
        floor === null ? `Lecture hall in ${building.name}` : building.name,
    },
    ...(floor !== null ? [{ label: "Floor", value: floorLabel(floor) }] : []),
    ...(nearestGate
      ? [{ label: "Closest gate", value: nearestGate.name }]
      : []),
  ];

  return (
    <DetailsSection
      title={code.code}
      action={
        <Button variant="outline" size="sm" onClick={onShowCampus}>
          Whole campus
        </Button>
      }
    >
      <dl className="flex flex-col divide-y divide-border">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4 py-2">
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="text-end font-semibold">{row.value}</dd>
          </div>
        ))}
      </dl>
      {beyondTop && (
        <p className="text-sm text-muted-foreground">
          Our map data gives {building.name} {building.levels} floors, so the
          highlight is on its top floor.
        </p>
      )}
    </DetailsSection>
  );
}
