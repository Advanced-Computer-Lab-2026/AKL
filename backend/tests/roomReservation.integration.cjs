require("./setupEnv");
const {
  describe,
  it,
  before: beforeAll,
  after: afterAll,
  beforeEach,
  afterEach,
  mock,
} = require("node:test");
const { expect } = require("expect");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

const M = require("../src/models");
const app = require("../src/app");
const {
  FULL_REASON,
  isLectureHallName,
  roomTypeForName,
} = require("../src/config/roomCatalogue");

// Sunday 13 Dec 2026, 07:00 in Cairo (UTC+2). The week started on Saturday 12 Dec.
const SUNDAY_MORNING = new Date("2026-12-13T05:00:00Z");
const WEEK = "2026-12-12";

let mongod;
let f;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all(Object.values(M).map((model) => model.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

const tokenFor = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET)}`,
});

const makeUser = (data) =>
  M.User.create({ passwordHash: "x", isActive: true, ...data });

const makeStudent = (n, studentType = "NORMAL") =>
  makeUser({
    fullName: `Student ${n}`,
    email: `s${n}@student.guc.edu.eg`,
    role: "STUDENT",
    studentProfile: {
      studentId: `56-${10000 + n}`,
      studentType,
      faculty: "MET",
      major: "CS",
      currentSemester: 5,
      academicStanding: "GOOD_ACADEMIC_STANDING",
      gpa: 2,
      studyGroup: "T1",
      ...(studentType === "ADVISING" ? { advisingReason: "FAILED_COURSES" } : {}),
    },
  });

const ask = (student, body) =>
  request(app)
    .post("/api/room-reservations/requests")
    .set(tokenFor(student))
    .send({
      roomType: "ELECTRONICS_LAB",
      day: "SUNDAY",
      period: 2,
      reason: "PROJECT",
      ...body,
    });

const decide = (id, body) =>
  request(app)
    .post(`/api/room-reservations/requests/${id}/decision`)
    .set(tokenFor(f.coordinator))
    .send(body);

beforeEach(async () => {
  mock.timers.enable({ apis: ["Date"], now: SUNDAY_MORNING });
  await Promise.all(Object.values(M).map((model) => model.deleteMany({})));
  f = {};
  f.coordinator = await makeUser({
    fullName: "Coord",
    email: "coord@guc.edu.eg",
    role: "COORDINATOR",
  });
  f.s1 = await makeStudent(1);
  f.s2 = await makeStudent(2, "ADVISING");
  f.s3 = await makeStudent(3);
  f.term = await M.AcademicTerm.create({
    academicYear: "2026-2027",
    season: "WINTER",
    termStart: new Date("2026-09-01T00:00:00Z"),
    termEnd: new Date("2027-08-31T00:00:00Z"),
    teachingStart: new Date("2026-09-20T00:00:00Z"),
    teachingEnd: new Date("2027-01-10T00:00:00Z"),
    advisingDeadline: new Date("2026-09-10T00:00:00Z"),
    swapDeadline: new Date("2026-09-30T00:00:00Z"),
    createdBy: f.coordinator._id,
  });
  f.lab = await M.Room.create({ name: "Electronics Lab", type: "ELECTRONICS_LAB" });
  // A class uses the lab on Sunday from 10:00 to 11:30 (period 2).
  await M.SlotGroup.create({
    offering: new mongoose.Types.ObjectId(),
    term: f.term._id,
    type: "LAB",
    groupNumber: 1,
    day: "SUNDAY",
    startTime: "10:00",
    endTime: "11:30",
    room: "Electronics Lab",
    maxCapacity: 20,
  });
});

afterEach(() => {
  mock.timers.reset();
});

describe("free rooms", () => {
  it("only recognizes H-number rooms as lecture halls", () => {
    expect(isLectureHallName("H1")).toBe(true);
    expect(isLectureHallName("H15")).toBe(true);
    expect(isLectureHallName("C3.105")).toBe(false);
    expect(roomTypeForName("H12")).toBe("LECTURE_ROOM");
    expect(roomTypeForName("C3.201")).toBeNull();
    expect(roomTypeForName("C7.02")).toBeNull();
  });

  it("does not expose C rooms as lecture halls even when they have the old type", async () => {
    await M.Room.create({ name: "C3.105", type: "LECTURE_ROOM" });
    await M.Room.create({ name: "H15", type: "LECTURE_ROOM" });

    const res = await request(app)
      .get("/api/room-reservations/board?type=LECTURE_ROOM")
      .set(tokenFor(f.coordinator));

    expect(res.status).toBe(200);
    const roomNames = res.body.data.days
      .flatMap((day) => day.periods)
      .flatMap((period) => period.rooms)
      .map((room) => room.name);
    expect(roomNames).toContain("H15");
    expect(roomNames).not.toContain("C3.105");
  });

  it("hides a period a class uses, and sends no capacity", async () => {
    const res = await request(app)
      .get("/api/room-reservations/availability?type=ELECTRONICS_LAB")
      .set(tokenFor(f.s1));
    expect(res.status).toBe(200);
    const sunday = res.body.data.days.find((d) => d.day === "SUNDAY");
    expect(sunday.periods.find((p) => p.period === 2).state).toBe("UNAVAILABLE");
    expect(sunday.periods.find((p) => p.period === 3).state).toBe("AVAILABLE");
    expect(JSON.stringify(res.body)).not.toMatch(/capacity|remaining|"total"/);
    expect(res.body.data.quota).toEqual({ used: 0, limit: 3 });
  });

  it("marks the days and periods that are over as passed", async () => {
    const res = await request(app)
      .get("/api/room-reservations/availability?type=ELECTRONICS_LAB")
      .set(tokenFor(f.s1));
    const saturday = res.body.data.days.find((d) => d.day === "SATURDAY");
    expect(saturday.periods.every((p) => p.state === "PASSED")).toBe(true);
    const sunday = res.body.data.days.find((d) => d.day === "SUNDAY");
    expect(sunday.periods.find((p) => p.period === 1).state).toBe("AVAILABLE");
  });

  it("keeps a new room closed outside its opening hours", async () => {
    await M.Room.deleteMany({});
    await M.Room.create({
      name: "Circuits Lab 1",
      type: "CIRCUITS_LAB",
      openPeriods: [{ day: "TUESDAY", period: 3 }],
    });
    const res = await request(app)
      .get("/api/room-reservations/availability?type=CIRCUITS_LAB")
      .set(tokenFor(f.s1));
    const open = res.body.data.days.flatMap((d) =>
      d.periods.filter((p) => p.state === "AVAILABLE").map((p) => `${d.day}${p.period}`),
    );
    expect(open).toEqual(["TUESDAY3"]);
  });

  it("offers after hours, 17:30 to 20:00, as a sixth period", async () => {
    const res = await request(app)
      .get("/api/room-reservations/availability?type=ELECTRONICS_LAB")
      .set(tokenFor(f.s1));
    const sunday = res.body.data.days.find((d) => d.day === "SUNDAY");
    expect(sunday.periods).toHaveLength(6);
    expect(sunday.periods[5]).toMatchObject({
      period: 6,
      start: "17:30",
      end: "20:00",
      state: "AVAILABLE",
    });
    const sent = await ask(f.s1, { period: 6 });
    expect(sent.status).toBe(201);
    expect(sent.body.data.request).toMatchObject({ start: "17:30", end: "20:00" });
  });

  it("is only for students", async () => {
    const res = await request(app)
      .get("/api/room-reservations/availability?type=ELECTRONICS_LAB")
      .set(tokenFor(f.coordinator));
    expect(res.status).toBe(403);
  });
});

describe("sending a request", () => {
  it("needs a note for the reason Other", async () => {
    const res = await ask(f.s1, { period: 3, reason: "OTHER", note: "" });
    expect(res.status).toBe(400);
  });

  it("refuses a period a class uses and a period that passed", async () => {
    expect((await ask(f.s1, { period: 2 })).body.error.code).toBe("NOT_AVAILABLE");
    expect((await ask(f.s1, { day: "SATURDAY", period: 5 })).body.error.code).toBe(
      "PERIOD_PASSED",
    );
  });

  it("lets a student with a class then reserve, but not the same period twice", async () => {
    expect((await ask(f.s1, { period: 3 })).status).toBe(201);
    const again = await ask(f.s1, { period: 3 });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("DUPLICATE_REQUEST");
  });

  it("allows 3 a week, counting pending and approved but not cancelled", async () => {
    const first = await ask(f.s1, { period: 3 });
    expect(first.body.data.request.status).toBe("PENDING");
    await ask(f.s1, { period: 4 });
    await ask(f.s1, { day: "MONDAY", period: 1 });
    const fourth = await ask(f.s1, { day: "MONDAY", period: 2 });
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.code).toBe("WEEKLY_LIMIT");

    const cancel = await request(app)
      .post(`/api/room-reservations/requests/${first.body.data.request.id}/cancel`)
      .set(tokenFor(f.s1));
    expect(cancel.body.data.request.status).toBe("CANCELLED");
    expect((await ask(f.s1, { day: "MONDAY", period: 2 })).status).toBe(201);
  });

  it("lets the student cancel only while pending", async () => {
    const sent = await ask(f.s1, { period: 3 });
    const id = sent.body.data.request.id;
    await decide(id, { outcome: "APPROVED", roomId: String(f.lab._id) });
    const res = await request(app)
      .post(`/api/room-reservations/requests/${id}/cancel`)
      .set(tokenFor(f.s1));
    expect(res.status).toBe(409);
  });

  it("tells the coordinators", async () => {
    await ask(f.s1, { period: 3 });
    const n = await M.Notification.find({ recipient: f.coordinator._id });
    expect(n.map((x) => x.type)).toEqual(["ROOM_REQUEST_ACTION_REQUIRED"]);
  });
});

describe("the coordinator's decision", () => {
  it("rejects only with a note, and tells the student why", async () => {
    const id = (await ask(f.s2, { period: 3 })).body.data.request.id;
    expect((await decide(id, { outcome: "REJECTED" })).status).toBe(400);
    const res = await decide(id, { outcome: "REJECTED", note: "Booked for an exam." });
    expect(res.body.data.request.status).toBe("REJECTED");
    const n = await M.Notification.findOne({ recipient: f.s2._id });
    expect(n.type).toBe("ROOM_REQUEST_DECIDED");
    expect(n.message).toContain("Booked for an exam.");
  });

  it("gives the student a room and shows it on the request", async () => {
    const id = (await ask(f.s1, { period: 3 })).body.data.request.id;
    const res = await decide(id, { outcome: "APPROVED", roomId: String(f.lab._id) });
    expect(res.body.data.request.room.name).toBe("Electronics Lab");
    const mine = await request(app)
      .get("/api/room-reservations/requests/mine")
      .set(tokenFor(f.s1));
    expect(mine.body.data.requests[0].room.name).toBe("Electronics Lab");
    const n = await M.Notification.findOne({ recipient: f.s1._id });
    expect(n.type).toBe("ROOM_REQUEST_DECIDED");
    expect(n.title).toBe("Room request accepted");
    expect(n.message).toContain("Electronics Lab");
  });

  it("won't use a room a class occupies", async () => {
    const id = (await ask(f.s1, { period: 3 })).body.data.request.id;
    await M.SlotGroup.create({
      offering: new mongoose.Types.ObjectId(),
      term: f.term._id,
      type: "LAB",
      groupNumber: 2,
      day: "SUNDAY",
      startTime: "11:45",
      endTime: "13:15",
      room: "Electronics Lab",
      maxCapacity: 20,
    });
    const res = await decide(id, { outcome: "APPROVED", roomId: String(f.lab._id) });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("ROOM_NOT_AVAILABLE");
  });

  it("rejects every other pending request when the last place is taken", async () => {
    // 7 of the 8 stations are already given out in period 3 on Sunday.
    for (let i = 0; i < 7; i += 1) {
      await M.RoomRequest.create({
        student: new mongoose.Types.ObjectId(),
        roomType: "ELECTRONICS_LAB",
        day: "SUNDAY",
        period: 3,
        weekStart: WEEK,
        reason: "STUDY",
        status: "APPROVED",
        room: f.lab._id,
      });
    }
    const a = (await ask(f.s1, { period: 3 })).body.data.request.id;
    const b = (await ask(f.s2, { period: 3 })).body.data.request.id;
    const c = (await ask(f.s3, { period: 3 })).body.data.request.id;

    const list = await request(app)
      .get("/api/room-reservations/requests")
      .set(tokenFor(f.coordinator));
    const row = list.body.data.find((r) => r.id === a);
    expect(row.capacity).toEqual({ remaining: 1, total: 8 });

    const res = await decide(a, { outcome: "APPROVED", roomId: String(f.lab._id) });
    expect(res.body.data.autoRejected.sort()).toEqual([b, c].sort());
    for (const id of [b, c]) {
      const doc = await M.RoomRequest.findById(id);
      expect(doc.status).toBe("REJECTED");
      expect(doc.decisionNote).toBe(FULL_REASON);
      expect(doc.autoRejected).toBe(true);
    }
    const n = await M.Notification.findOne({ recipient: f.s2._id });
    expect(n.message).toContain("No more available spaces");

    const grid = await request(app)
      .get("/api/room-reservations/availability?type=ELECTRONICS_LAB")
      .set(tokenFor(f.s3));
    const cell = grid.body.data.days
      .find((d) => d.day === "SUNDAY")
      .periods.find((p) => p.period === 3);
    expect(cell.state).toBe("UNAVAILABLE");
  });

  it("is only for coordinators", async () => {
    const id = (await ask(f.s1, { period: 3 })).body.data.request.id;
    const res = await request(app)
      .post(`/api/room-reservations/requests/${id}/decision`)
      .set(tokenFor(f.s1))
      .send({ outcome: "REJECTED", note: "x" });
    expect(res.status).toBe(403);
  });
});

describe("the weekly reset", () => {
  it("lists this week's requests by default and every week's on request", async () => {
    await ask(f.s1, { period: 3 });
    await M.RoomRequest.create({
      student: f.s1._id,
      roomType: "ELECTRONICS_LAB",
      day: "MONDAY",
      period: 1,
      weekStart: "2026-12-05",
      reason: "STUDY",
      status: "REJECTED",
      decisionNote: "Old.",
    });
    const week = await request(app)
      .get("/api/room-reservations/requests")
      .set(tokenFor(f.coordinator));
    expect(week.body.data).toHaveLength(1);
    const all = await request(app)
      .get("/api/room-reservations/requests?scope=all")
      .set(tokenFor(f.coordinator));
    expect(all.body.data).toHaveLength(2);
  });

  it("starts the next week with every room free and the count back to 3", async () => {
    const id = (await ask(f.s1, { period: 3 })).body.data.request.id;
    await decide(id, { outcome: "APPROVED", roomId: String(f.lab._id) });
    await ask(f.s1, { period: 4 });
    await ask(f.s1, { day: "MONDAY", period: 1 });

    mock.timers.setTime(new Date("2026-12-20T05:00:00Z").getTime());
    const mine = await request(app)
      .get("/api/room-reservations/requests/mine")
      .set(tokenFor(f.s1));
    expect(mine.body.data.requests).toHaveLength(0);
    expect(mine.body.data.quota).toEqual({ used: 0, limit: 3 });
    const res = await ask(f.s1, { period: 3 });
    expect(res.status).toBe(201);
    const board = await request(app)
      .get("/api/room-reservations/board?type=ELECTRONICS_LAB")
      .set(tokenFor(f.coordinator));
    const cell = board.body.data.days
      .find((d) => d.day === "SUNDAY")
      .periods.find((p) => p.period === 3);
    expect(cell).toMatchObject({ total: 8, remaining: 8 });
  });
});
