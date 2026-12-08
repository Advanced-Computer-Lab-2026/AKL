import { DetailTile } from "@/components/DetailTile";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import { floorLabel } from "@/lib/campusRooms";

import type { RoomLocation, RoomLookup } from "../types";

interface RoomLookupCardProps {
  lookup: RoomLookup;
  onShowCampus: () => void;
}

/** What the map knows about the room asked for, in words. */
export function RoomLookupCard({ lookup, onShowCampus }: RoomLookupCardProps) {
  if (lookup.status === "found") {
    return <FoundRoom location={lookup.location} onShowCampus={onShowCampus} />;
  }

  return (
    <SectionCard
      title={lookup.status === "empty" ? "Find a room" : lookup.query}
    >
      <div
        aria-live="polite"
        className="flex flex-col gap-3 text-muted-foreground"
      >
        {lookup.status === "empty" && (
          <p>
            Type a room code such as <strong>C7.301</strong> (building C7, 3rd
            floor) or a lecture hall such as <strong>H12</strong>. Rooms in your
            schedule link here too.
          </p>
        )}
        {lookup.status === "unreadable" && (
          <p>
            The map finds rooms by their code, like C7.301 or H12. Rooms named
            in words, like labs, aren't on it yet.
          </p>
        )}
        {lookup.status === "unknown" && (
          <p>
            {lookup.code.kind === "hall"
              ? `Lecture hall ${lookup.code.hall} isn't on the map.`
              : `There's no building ${lookup.code.building} on the map. Check the room code.`}
          </p>
        )}
      </div>
    </SectionCard>
  );
}

interface FoundRoomProps {
  location: RoomLocation;
  onShowCampus: () => void;
}

function FoundRoom({ location, onShowCampus }: FoundRoomProps) {
  const { code, building, floor, nearestGate } = location;
  const beyondTop = floor !== null && floor >= Math.max(building.levels, 1);

  return (
    <SectionCard
      title={<span className="tabular-nums">{code.code}</span>}
      aside={
        <Button variant="outline" size="sm" onClick={onShowCampus}>
          Whole campus
        </Button>
      }
    >
      <div aria-live="polite" className="flex flex-col gap-3">
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <DetailTile label="Building">
            {floor === null
              ? `Lecture hall in ${building.name}`
              : building.name}
          </DetailTile>
          {floor !== null && (
            <DetailTile label="Floor">{floorLabel(floor)}</DetailTile>
          )}
          {nearestGate && (
            <DetailTile label="Closest gate">{nearestGate.name}</DetailTile>
          )}
        </dl>
        {beyondTop && (
          <p className="text-sm text-muted-foreground">
            Our map data gives {building.name} {building.levels} floors, so the
            highlight is on its top floor.
          </p>
        )}
      </div>
    </SectionCard>
  );
}
