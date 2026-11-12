const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  CalendarConnection: {
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
    deleteMany: jest.fn(),
  },
  SlotGroup: { find: jest.fn() },
  Course: { find: jest.fn() },
  CourseOffering: { find: jest.fn() },
  Instructor: { find: jest.fn() },
  ActivityLog: { create: jest.fn() },
}));

/** Chainable stand-in for a Mongoose query that resolves to `result`. */
const query = (result) => {
  const q = {
    select: () => q,
    sort: () => q,
    lean: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

const users = {
  coordinator: {
    _id: "c1",
    role: "COORDINATOR",
    isActive: true,
    fullName: "Mona",
    email: "mona@guc.edu.eg",
  },
  student: {
    _id: "5e",
    role: "STUDENT",
    isActive: true,
    fullName: "Sara",
    email: "sara@student.guc.edu.eg",
  },
  otherStudent: {
    _id: "5f",
    role: "STUDENT",
    isActive: true,
    fullName: "Omar",
    email: "omar@student.guc.edu.eg",
  },
};
const oid = (user) => "64b0000000000000000000" + user._id;
const STUDENT_OID = oid(users.student);
const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: oid(user), role: user.role }, process.env.JWT_SECRET)}`,
});

const TERM = {
  _id: "64b000000000000000000100",
  academicYear: "2026-2027",
  season: "WINTER",
  termStart: new Date("2026-09-20T00:00:00.000Z"),
  termEnd: new Date("2027-01-20T00:00:00.000Z"),
  teachingStart: new Date("2026-09-26T00:00:00.000Z"),
  teachingEnd: new Date("2026-12-24T00:00:00.000Z"),
};

let app, models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const byOid = Object.fromEntries(
    Object.values(users).map((u) => [
      oid(u),
      { ...u, _id: oid(u) },
    ]),
  );
  models.User.findById.mockImplementation((id) => query(byOid[String(id)] ?? null));
  models.AcademicTerm.findOne.mockReturnValue(query(TERM));
  models.CalendarConnection.find.mockReturnValue(query([]));
  models.CalendarConnection.findOneAndUpdate.mockReturnValue(Promise.resolve({}));
  models.CalendarConnection.updateOne.mockReturnValue(Promise.resolve({ modifiedCount: 1 }));
  models.CalendarConnection.deleteMany.mockReturnValue(Promise.resolve({ deletedCount: 1 }));
  models.ActivityLog.create.mockReturnValue(Promise.resolve({}));
});

describe("Req 116 — Third-party calendar OAuth & processed schedule synchronization", () => {
  test("forbids non-student roles from accessing calendar endpoints", async () => {
    const res = await request(app)
      .get("/api/schedules/me/calendar/status")
      .set(bearer(users.coordinator));
    expect(res.status).toBe(403);
  });

  test("generates an OAuth 2.0 authorization URL with a signed state token", async () => {
    const res = await request(app)
      .get("/api/schedules/me/calendar/oauth-url?provider=GOOGLE")
      .set(bearer(users.student));

    expect(res.status).toBe(200);
    expect(res.body.data.provider).toBe("GOOGLE");
    expect(res.body.data.authorizationUrl).toContain("state=");
    expect(res.body.data.state).toBeDefined();
  });

  test("rejects any callback payload attempting to send a calendar password", async () => {
    const res = await request(app)
      .post("/api/schedules/me/calendar/callback")
      .set(bearer(users.student))
      .send({
        code: "sandbox_oauth_google_code",
        state: "some-state",
        password: "secret-calendar-password",
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  test("verifies OAuth state ownership and exchanges code for tokens on callback", async () => {
    const urlRes = await request(app)
      .get("/api/schedules/me/calendar/oauth-url?provider=MICROSOFT")
      .set(bearer(users.student));
    const { state } = urlRes.body.data;

    // Another student cannot use this student's OAuth state
    const mismatchRes = await request(app)
      .post("/api/schedules/me/calendar/callback")
      .set(bearer(users.otherStudent))
      .send({ code: "sandbox_oauth_microsoft_code", state });
    expect(mismatchRes.status).toBe(403);
    expect(mismatchRes.body.error.code).toBe("OAUTH_STATE_MISMATCH");

    models.CalendarConnection.find.mockReturnValue(
      query([
        {
          provider: "MICROSOFT",
          connectedEmail: "sara@student.guc.edu.eg",
          calendarId: "primary",
          lastSyncedAt: null,
          syncedEvents: [],
        },
      ]),
    );

    const okRes = await request(app)
      .post("/api/schedules/me/calendar/callback")
      .set(bearer(users.student))
      .send({ code: "sandbox_oauth_microsoft_code", state });

    expect(okRes.status).toBe(200);
    expect(okRes.body.data.connected).toBe(true);
    expect(okRes.body.data.provider).toBe("MICROSOFT");
    expect(models.CalendarConnection.findOneAndUpdate).toHaveBeenCalledWith(
      { student: STUDENT_OID, provider: "MICROSOFT" },
      expect.objectContaining({
        $set: expect.objectContaining({
          connectedEmail: "sara@student.guc.edu.eg",
          accessToken: expect.any(String),
        }),
      }),
      { upsert: true, new: true },
    );
  });

  test("refuses synchronization when the student's schedule is not yet processed", async () => {
    models.CalendarConnection.findOne.mockReturnValue(
      query({
        _id: "conn1",
        student: STUDENT_OID,
        provider: "GOOGLE",
        accessToken: "sandbox_access_google_1",
      }),
    );
    models.Schedule.findOne.mockReturnValue(
      query({
        _id: "sch1",
        student: STUDENT_OID,
        term: TERM._id,
        scheduleType: "ADVISING",
        workflowStatus: "READY_FOR_STUDENT_REVIEW",
        entries: [],
      }),
    );

    const res = await request(app)
      .post("/api/schedules/me/calendar/sync")
      .set(bearer(users.student))
      .send({});

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SCHEDULE_NOT_PROCESSED");
  });

  test("synchronizes a processed schedule into recurring weekly events in Africa/Cairo timezone with course, slot type, time, room, and instructor", async () => {
    models.CalendarConnection.findOne.mockReturnValue(
      query({
        _id: "conn1",
        student: STUDENT_OID,
        provider: "GOOGLE",
        connectedEmail: "sara@student.guc.edu.eg",
        accessToken: "sandbox_access_google_1",
        syncedEvents: [],
      }),
    );
    models.Schedule.findOne.mockReturnValue(
      query({
        _id: "sch1",
        student: STUDENT_OID,
        term: TERM._id,
        scheduleType: "ADVISING",
        workflowStatus: "PROCESSED",
        entries: [
          {
            offering: "off1",
            course: "course1",
            lectureSlot: "slotL1",
            tutorialSlot: "slotT1",
          },
        ],
      }),
    );
    models.SlotGroup.find.mockReturnValue(
      query([
        {
          _id: "slotL1",
          offering: "off1",
          type: "LECTURE",
          groupNumber: 1,
          day: "SUNDAY",
          startTime: "08:30",
          endTime: "10:00",
          room: "H3",
        },
        {
          _id: "slotT1",
          offering: "off1",
          type: "TUTORIAL",
          groupNumber: 2,
          day: "TUESDAY",
          startTime: "10:15",
          endTime: "11:45",
          room: "C7.201",
        },
      ]),
    );
    models.Course.find.mockReturnValue(
      query([{ _id: "course1", code: "CSEN 501", name: "Databases I" }]),
    );
    models.CourseOffering.find.mockReturnValue(
      query([{ _id: "off1", course: "course1", instructors: ["inst1"] }]),
    );
    models.Instructor.find.mockReturnValue(
      query([{ _id: "inst1", fullName: "Dr. Karim Nabil", email: "karim@guc.edu.eg" }]),
    );

    const res = await request(app)
      .post("/api/schedules/me/calendar/sync")
      .set(bearer(users.student))
      .send({ provider: "GOOGLE" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      provider: "GOOGLE",
      syncedEventsCount: 2,
      timeZone: "Africa/Cairo",
      teachingStart: "2026-09-26",
      teachingEnd: "2026-12-24",
    });

    const [lectureEvent, tutorialEvent] = res.body.data.events;
    expect(lectureEvent).toMatchObject({
      courseCode: "CSEN 501",
      courseName: "Databases I",
      slotType: "LECTURE",
      day: "SUNDAY",
      startTime: "08:30",
      endTime: "10:00",
      room: "H3",
      instructors: ["Dr. Karim Nabil"],
      start: { dateTime: "2026-09-27T08:30:00", timeZone: "Africa/Cairo" },
      end: { dateTime: "2026-09-27T10:00:00", timeZone: "Africa/Cairo" },
      recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=SU;UNTIL=20261224T235959Z"],
    });
    expect(lectureEvent.description).toContain("Instructor: Dr. Karim Nabil");
    expect(tutorialEvent).toMatchObject({
      courseCode: "CSEN 501",
      slotType: "TUTORIAL",
      day: "TUESDAY",
      room: "C7.201",
      recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20261224T235959Z"],
    });
  });
});
