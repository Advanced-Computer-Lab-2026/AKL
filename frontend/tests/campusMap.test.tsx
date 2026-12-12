import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { RoomLink } from "@/components/RoomLink";
import { CAMPUS, lookUpRoom } from "@/features/campus-map/campusData";
import {
  labelAnchors,
  PRAYER_LABEL_DISTANCE,
  TARGET_LABEL_ID,
} from "@/features/campus-map/labels";
import { suggest, suggestionIndex } from "@/features/campus-map/suggestions";
import { WeekGrid } from "@/features/schedule/components/WeekGrid";
import type { ScheduleSession, ScheduleView } from "@/features/schedule/types";
import {
  campusMapPath,
  capRoomCode,
  floorLabel,
  parseRoomCode,
} from "@/lib/campusRooms";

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
    expect(lookUpRoom(CAMPUS, "Z7.101").status).toBe("unknown");
    expect(lookUpRoom(CAMPUS, "H99").status).toBe("unknown");
    expect(lookUpRoom(CAMPUS, "Electronics Lab").status).toBe("unreadable");
    expect(lookUpRoom(CAMPUS, "  ").status).toBe("empty");
  });
});

describe("room code length", () => {
  it("reads at most three digits after the dot", () => {
    expect(parseRoomCode("C7.3011")).toBeNull();
    expect(parseRoomCode("C7.301")).not.toBeNull();
  });

  it("drops digits typed past the third, and leaves other text alone", () => {
    expect(capRoomCode("C7.3011")).toBe("C7.301");
    expect(capRoomCode("c7 30199")).toBe("c7 301");
    expect(capRoomCode("C7.30")).toBe("C7.30");
    expect(capRoomCode("Gym 2024")).toBe("Gym 2024");
  });
});

describe("room code limits", () => {
  it("reads floors 0 to 3: two digits on the ground floor, three above it", () => {
    expect(parseRoomCode("C7.02")).toMatchObject({ floor: 0, room: "02" });
    expect(parseRoomCode("D7.09")).not.toBeNull();
    expect(parseRoomCode("B7.105")).toMatchObject({ floor: 1 });
    expect(parseRoomCode("C7.399")).toMatchObject({ floor: 3 });
    expect(parseRoomCode("C7.45")).toBeNull();
    expect(parseRoomCode("C7.26")).toBeNull();
    expect(parseRoomCode("C7.012")).toBeNull();
    expect(parseRoomCode("C7.401")).toBeNull();
    expect(parseRoomCode("C7.2")).toBeNull();
  });

  it("reads buildings up to 7, and halls up to H20", () => {
    expect(parseRoomCode("C8.101")).toBeNull();
    expect(parseRoomCode("D9.02")).toBeNull();
    expect(parseRoomCode("H20")).not.toBeNull();
  });

  it("ignores what a room code can't have as it's typed", () => {
    expect(capRoomCode("C7.4")).toBe("C7.");
    expect(capRoomCode("C7.401")).toBe("C7.");
    expect(capRoomCode("c7 9")).toBe("c7 ");
    expect(capRoomCode("C7.021")).toBe("C7.02");
    expect(capRoomCode("C7.0")).toBe("C7.0");
    expect(capRoomCode("C7.3")).toBe("C7.3");
    expect(capRoomCode("C7.399")).toBe("C7.399");
    expect(capRoomCode("C8")).toBe("C");
    expect(capRoomCode("d9")).toBe("d");
    expect(capRoomCode("B7")).toBe("B7");
    expect(capRoomCode("H12")).toBe("H12");
    expect(capRoomCode("H19")).toBe("H19");
    expect(capRoomCode("Gym 2024")).toBe("Gym 2024");
  });
});

describe("rooms past 25 on a floor", () => {
  const approximate = (room: string) => {
    const lookup = lookUpRoom(CAMPUS, room);
    if (lookup.status !== "found") throw new Error(`${room} not found`);
    return lookup.location.approximate;
  };

  it("are likely around here, not exact", () => {
    expect(approximate("C7.326")).toBe(true);
  });

  it("are exact up to 25", () => {
    expect(approximate("C7.325")).toBe(false);
    expect(approximate("C7.301")).toBe(false);
    expect(approximate("H12")).toBe(false);
  });
});

describe("closest gate", () => {
  it("never offers Gate 2, which is always locked", () => {
    for (const building of CAMPUS.buildings) {
      if (!building.name) continue;
      const lookup = lookUpRoom(CAMPUS, building.name.replace("Building ", ""));
      if (lookup.status !== "found") continue;
      expect(lookup.location.nearestGate?.ref, building.name).not.toBe("2");
    }
    expect(CAMPUS.gates.find((g) => g.ref === "2")?.closed).toBe(true);
  });
});

describe("finding buildings and places by name", () => {
  it("finds a whole building", () => {
    const lookup = lookUpRoom(CAMPUS, "c7");
    expect(lookup.status).toBe("found");
    if (lookup.status !== "found") return;
    expect(lookup.location).toMatchObject({ kind: "building", title: "C7" });
  });

  it("finds the gym in building N", () => {
    const lookup = lookUpRoom(CAMPUS, "Gym");
    expect(lookup.status).toBe("found");
    if (lookup.status !== "found") return;
    expect(lookup.location).toMatchObject({ kind: "place", title: "Gym" });
    expect(lookup.location.building.name).toBe("N");
  });
});

describe("prayer rooms", () => {
  it("finds the women's room in C4 and the men's in C1, on the ground floor", () => {
    for (const [name, building] of [
      ["Women's prayer room", "C4"],
      ["Men's prayer room", "C1"],
    ]) {
      const lookup = lookUpRoom(CAMPUS, name);
      if (lookup.status !== "found") throw new Error(`${name} not found`);
      expect(lookup.location.building.name).toBe(building);
      expect(lookup.location.floor).toBe(0);
    }
  });

  it("are labelled only up close, unless searched for", () => {
    const upClose = (anchors: { maxDistance?: number; id: string }[]) =>
      anchors.filter((a) => a.maxDistance === PRAYER_LABEL_DISTANCE);
    expect(upClose(labelAnchors(null))).toHaveLength(2);

    const found = lookUpRoom(CAMPUS, "Men's prayer room");
    if (found.status !== "found") throw new Error("not found");
    const anchors = labelAnchors(found.location);
    // The men's room shows as the found card; only the women's label waits.
    expect(upClose(anchors)).toHaveLength(1);
    expect(anchors.map((a) => a.id)).toContain(TARGET_LABEL_ID);
  });

  it("suggests both when typing prayer", () => {
    const labels = suggest(CAMPUS, suggestionIndex(CAMPUS), "pray").map(
      (s) => s.label,
    );
    expect(labels).toEqual(["Women's prayer room", "Men's prayer room"]);
  });
});

describe("Student Affairs", () => {
  it("is found in B4 and suggested as you type", () => {
    const lookup = lookUpRoom(CAMPUS, "student affairs");
    if (lookup.status !== "found") throw new Error("not found");
    expect(lookup.location.building.name).toBe("B4");
    const labels = suggest(CAMPUS, suggestionIndex(CAMPUS), "stud").map(
      (s) => s.label,
    );
    expect(labels).toContain("Student Affairs");
  });
});

describe("Financial Office", () => {
  it("is in B4 on the first floor, next to Student Affairs", () => {
    const office = lookUpRoom(CAMPUS, "financial office");
    const affairs = lookUpRoom(CAMPUS, "student affairs");
    if (office.status !== "found" || affairs.status !== "found")
      throw new Error("not found");
    expect(office.location.building.name).toBe("B4");
    expect(office.location.floor).toBe(1);
    expect(affairs.location.floor).toBe(1);
    const [ox, oy] = office.location.point;
    const [ax, ay] = affairs.location.point;
    expect(Math.hypot(ox - ax, oy - ay)).toBeLessThan(20);
  });

  it("is suggested for fin and fees", () => {
    const index = suggestionIndex(CAMPUS);
    for (const typed of ["fin", "fees"]) {
      expect(suggest(CAMPUS, index, typed).map((s) => s.label)).toContain(
        "Financial Office",
      );
    }
  });
});

describe("Admissions Office", () => {
  it("is found and suggested as you type", () => {
    const lookup = lookUpRoom(CAMPUS, "admissions office");
    if (lookup.status !== "found") throw new Error("not found");
    expect(lookup.location.building.name).toBe("Admissions Office");
    expect(
      suggest(CAMPUS, suggestionIndex(CAMPUS), "admi").map((s) => s.label),
    ).toContain("Admissions Office");
    const [first] = suggest(CAMPUS, suggestionIndex(CAMPUS), "admissions");
    expect(first.detail).toBe("Building · 1 floor");
  });
});

describe("search suggestions", () => {
  const index = suggestionIndex(CAMPUS);
  const labels = (typed: string) =>
    suggest(CAMPUS, index, typed).map((s) => s.label);

  it("suggests nothing for an empty box", () => {
    expect(labels("  ")).toEqual([]);
  });

  it("suggests halls, buildings and places by what they start with", () => {
    expect(labels("h1")[0]).toBe("H1");
    expect(labels("h1")).toContain("H12");
    expect(labels("c7")).toContain("C7");
    expect(labels("gy")).toEqual(["Gym"]);
    expect(labels("fitness")).toEqual(["Gym"]);
  });

  it("offers a typed room code first, with its floor", () => {
    const [first] = suggest(CAMPUS, index, "C7.301");
    expect(first).toMatchObject({ query: "C7.301", detail: "C7 · 3rd floor" });
  });

  it("keeps the list short", () => {
    expect(labels("1").length).toBeLessThanOrEqual(8);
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

function weekWith(...sessions: ScheduleSession[]) {
  const week = {
    SATURDAY: [],
    SUNDAY: [],
    MONDAY: [],
    TUESDAY: [],
    WEDNESDAY: [],
    THURSDAY: [],
    FRIDAY: [],
  } as unknown as ScheduleView["week"];
  for (const session of sessions) week[session.day].push(session);
  return {
    week,
    courses: sessions.map((s) => ({
      course: { id: s.courseCode, code: s.courseCode, name: s.courseName },
    })),
  };
}

const TUTORIAL: ScheduleSession = {
  courseCode: "MATH 501",
  courseName: "Mathematics V",
  type: "TUTORIAL",
  groupNumber: 1,
  day: "TUESDAY",
  startTime: "15:45",
  endTime: "17:15",
  room: "C3.205",
};

const LAB: ScheduleSession = {
  ...TUTORIAL,
  courseCode: "PHYS 101",
  courseName: "Physics I",
  type: "LAB",
  day: "MONDAY",
  room: "Physics Lab 1",
};

describe("WeekGrid with locateRooms", () => {
  it("opens a View location button to the class's room", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <WeekGrid schedule={weekWith(TUTORIAL)} locateRooms />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: /MATH 501/ }));
    expect(
      (await screen.findByRole("link", { name: "View location" })).getAttribute(
        "href",
      ),
    ).toBe(campusMapPath("C3.205"));
  });

  it("says so when the room isn't on the map", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <WeekGrid schedule={weekWith(LAB)} locateRooms />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: /PHYS 101/ }));
    expect(
      await screen.findByText("Physics Lab 1 isn't on the campus map yet."),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "View location" })).toBeNull();
  });

  it("keeps classes plain without it, as staff and swap previews show them", () => {
    render(
      <MemoryRouter>
        <WeekGrid schedule={weekWith(TUTORIAL)} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("button", { name: /MATH 501/ })).toBeNull();
    expect(screen.getByText("MATH 501")).toBeTruthy();
  });
});
