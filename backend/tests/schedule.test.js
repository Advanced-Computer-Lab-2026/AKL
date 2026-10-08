const jwt = require("jsonwebtoken");
const request = require("supertest");

jest.mock("../src/models", () => ({
  User: { findById: jest.fn() },
  AcademicTerm: { findOne: jest.fn() },
  Schedule: { findOne: jest.fn() },
  ScheduleTemplate: { findOne: jest.fn() },
  SlotGroup: { find: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn() },
  Course: { find: jest.fn() },
  CourseOffering: { find: jest.fn() },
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
  coordinator: { _id: "c1", role: "COORDINATOR", isActive: true, fullName: "Mona", email: "m@guc.edu.eg" },
  advisor: { _id: "ad", role: "ADVISOR", isActive: true },
  student: { _id: "5e", role: "STUDENT", isActive: true, fullName: "Sara" },
  other: { _id: "5f", role: "STUDENT", isActive: true, fullName: "Other" },
};
const oid = (user) => "64b0000000000000000000" + user._id;
const STUDENT_OID = oid(users.student);
const bearer = (user) => ({
  Authorization: `Bearer ${jwt.sign({ sub: oid(user), role: user.role }, process.env.JWT_SECRET)}`,
});

let app, models;

beforeEach(() => {
  jest.isolateModules(() => {
    models = require("../src/models");
    app = require("../src/app");
  });
  const byOid = Object.fromEntries(Object.values(users).map((u) => [oid(u), u]));
  models.User.findById.mockImplementation((id) => query(byOid[String(id)] ?? null));
  models.AcademicTerm.findOne.mockReturnValue(query({ _id: "term1" }));
  models.SlotGroup.find.mockReturnValue(
    query([{ _id: "L1", type: "LECTURE", groupNumber: 1, day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "C3.101" }]),
  );
  models.Course.find.mockReturnValue(query([{ _id: "c-1", code: "CSEN 501", name: "Databases", creditHours: 4 }]));
});

const schedule = (workflowStatus) => ({
  _id: "sch1",
  term: "term1",
  scheduleType: "ADVISING",
  workflowStatus,
  entries: [{ offering: "o1", course: "c-1", lectureSlot: "L1" }],
});

describe("GET /api/schedules/me", () => {
  test("hides an advising draft from the student", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("DRAFT")));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("SCHEDULE_NOT_FOUND");
  });

  test("shows a review-ready schedule as a weekly calendar with days off", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("READY_FOR_STUDENT_REVIEW")));
    const res = await request(app).get("/api/schedules/me").set(bearer(users.student));
    expect(res.status).toBe(200);
    expect(res.body.data.week.SUNDAY).toHaveLength(1);
    expect(res.body.data.week.SUNDAY[0]).toMatchObject({ courseCode: "CSEN 501", room: "C3.101" });
    expect(res.body.data.daysOff).toEqual(["SATURDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY"]);
  });
});

describe("GET /api/students/:studentId/schedule", () => {
  test("lets an advisor see a draft", async () => {
    models.Schedule.findOne.mockReturnValue(query(schedule("DRAFT")));
    const res = await request(app).get(`/api/students/${STUDENT_OID}/schedule`).set(bearer(users.advisor));
    expect(res.status).toBe(200);
  });

  test("forbids students from using the staff route", async () => {
    const res = await request(app).get(`/api/students/${STUDENT_OID}/schedule`).set(bearer(users.other));
    expect(res.status).toBe(403);
  });
});

describe("PUT /api/students/:studentId/standard-schedule", () => {
  const assign = (user = users.coordinator, groupNumber = 2) =>
    request(app).put(`/api/students/${STUDENT_OID}/standard-schedule`).set(bearer(user)).send({ groupNumber });

  test("is coordinator-only", async () => {
    expect((await assign(users.advisor)).status).toBe(403);
  });

  test("rejects an invalid group number with a field error", async () => {
    const res = await assign(users.coordinator, 0);
    expect(res.status).toBe(400);
    expect(res.body.error.details.fieldErrors.groupNumber).toBeDefined();
  });

  test("rejects advising students", async () => {
    users.student.studentProfile = { studentType: "ADVISING", major: "CS", currentSemester: 3 };
    const res = await assign();
    expect(res.body.error.code).toBe("NOT_A_NORMAL_STUDENT");
  });

  test("refuses an unpublished template and reports a missing one", async () => {
    users.student.studentProfile = { studentType: "NORMAL", major: "CS", currentSemester: 5 };
    models.ScheduleTemplate.findOne.mockReturnValue(Promise.resolve({ publicationStatus: "UNPUBLISHED" }));
    expect((await assign()).body.error.code).toBe("TEMPLATE_NOT_PUBLISHED");
    models.ScheduleTemplate.findOne.mockReturnValue(Promise.resolve(null));
    expect((await assign()).body.error.code).toBe("TEMPLATE_NOT_FOUND");
  });
});

describe("GET /api/schedule-templates/options", () => {
  test("lists current-term offerings with their slots for the coordinator", async () => {
    models.CourseOffering.find.mockReturnValue(query([{ _id: "o1", course: "c-1" }]));
    models.SlotGroup.find.mockReturnValue(
      query([{ _id: "L1", offering: "o1", type: "LECTURE", groupNumber: 1, day: "SUNDAY", startTime: "08:30", endTime: "10:00", room: "H3" }]),
    );
    const res = await request(app).get("/api/schedule-templates/options").set(bearer(users.coordinator));
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ offering: "o1", courseCode: "CSEN 501" });
    expect(res.body.data[0].slots[0]).toMatchObject({ id: "L1", type: "LECTURE" });
  });
});
