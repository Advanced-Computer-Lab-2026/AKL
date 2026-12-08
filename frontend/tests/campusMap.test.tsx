import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { RoomLink } from "@/components/RoomLink";
import { CAMPUS, lookUpRoom } from "@/features/campus-map/campusData";
import { campusMapPath, floorLabel, parseRoomCode } from "@/lib/campusRooms";

describe("parseRoomCode", () => {
  it("reads building rooms, with the floor from the hundreds", () => {
    expect(parseRoomCode("C7.301")).toEqual({
      kind: "room",
      code: "C7.301",
      building: "C7",
      floor: 3,
      room: "301",
    });
    expect(parseRoomCode(" d4 105 ")).toMatchObject({
      code: "D4.105",
      floor: 1,
    });
  });

  it("puts two-digit rooms on the ground floor", () => {
    expect(parseRoomCode("C7.02")).toMatchObject({ building: "C7", floor: 0 });
  });

  it("reads lecture halls", () => {
    expect(parseRoomCode("h12")).toEqual({
      kind: "hall",
      code: "H12",
      hall: "H12",
    });
  });

  it("leaves rooms named in words alone", () => {
    expect(parseRoomCode("Physics Lab 1")).toBeNull();
    expect(parseRoomCode("DEMO-1")).toBeNull();
    expect(parseRoomCode("")).toBeNull();
  });
});

describe("floorLabel", () => {
  it("names floors", () => {
    expect(floorLabel(0)).toBe("Ground floor");
    expect(floorLabel(1)).toBe("1st floor");
    expect(floorLabel(2)).toBe("2nd floor");
    expect(floorLabel(3)).toBe("3rd floor");
    expect(floorLabel(11)).toBe("11th floor");
  });
});

describe("lookUpRoom on the GUC campus", () => {
  it("finds a building room and the closest gate", () => {
    const lookup = lookUpRoom(CAMPUS, "C7.301");
    expect(lookup.status).toBe("found");
    if (lookup.status !== "found") return;
    expect(lookup.location.building.name).toBe("C7");
    expect(lookup.location.floor).toBe(3);
    expect(lookup.location.nearestGate?.name).toMatch(/^Gate /);
  });

  it("finds every lecture hall in a building", () => {
    for (let n = 1; n <= 20; n++) {
      const lookup = lookUpRoom(CAMPUS, `H${n}`);
      expect(lookup.status, `H${n}`).toBe("found");
    }
  });

  it("finds rooms in Building A", () => {
    const lookup = lookUpRoom(CAMPUS, "A.101");
    expect(lookup.status).toBe("found");
  });

  it("says when a building or hall is not on the map", () => {
    expect(lookUpRoom(CAMPUS, "Z9.101").status).toBe("unknown");
    expect(lookUpRoom(CAMPUS, "H99").status).toBe("unknown");
    expect(lookUpRoom(CAMPUS, "Electronics Lab").status).toBe("unreadable");
    expect(lookUpRoom(CAMPUS, "  ").status).toBe("empty");
  });
});

describe("RoomLink", () => {
  it("links room codes to the campus map", () => {
    render(
      <MemoryRouter>
        <RoomLink room="C7.301" />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: "C7.301" }).getAttribute("href"),
    ).toBe(campusMapPath("C7.301"));
  });

  it("keeps rooms the map can't place as plain text", () => {
    render(
      <MemoryRouter>
        <RoomLink room="Physics Lab 1" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Physics Lab 1")).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
