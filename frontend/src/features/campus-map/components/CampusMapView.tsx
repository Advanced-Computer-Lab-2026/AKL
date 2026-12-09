import * as React from "react";
import { useSearchParams } from "react-router";

import { CAMPUS, lookUpRoom } from "../campusData";
import { CampusScene } from "./CampusScene";
import { RoomLookupDetails } from "./RoomLookupDetails";
import { RoomSearchForm } from "./RoomSearchForm";

/** The room search beside the 3D campus. The room lives in the URL (?room=C7.301). */
export function CampusMapView() {
  const [params, setParams] = useSearchParams();
  const query = params.get("room") ?? "";
  // Kept stable per query, so the camera only flies when the room changes.
  const lookup = React.useMemo(() => lookUpRoom(CAMPUS, query), [query]);

  function handleSearch(room: string) {
    const trimmed = room.trim();
    setParams(trimmed ? { room: trimmed } : {});
  }

  return (
    <div className="grid flex-1 gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="flex flex-col gap-6">
        <RoomSearchForm
          key={query}
          initialValue={query}
          onSearch={handleSearch}
        />
        <RoomLookupDetails
          lookup={lookup}
          onShowCampus={() => handleSearch("")}
        />
      </div>
      <figure className="relative h-[70vh] min-h-96 overflow-hidden rounded-large border border-border">
        <CampusScene
          location={lookup.status === "found" ? lookup.location : null}
        />
        <figcaption className="pointer-events-none absolute end-3 bottom-3 rounded-control bg-card px-2 py-1 text-xs text-muted-foreground">
          Drag to turn · right-drag to move · scroll to zoom · © OpenStreetMap
          contributors
        </figcaption>
      </figure>
    </div>
  );
}
